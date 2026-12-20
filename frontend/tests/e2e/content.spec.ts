import { expect, test } from '@playwright/test';
import { completeSetup, fullJourneyToConsent, fullJourneyToDone, passAudioCheck, acceptConsent, startAsGuest, fillProfile } from './helpers';

const FORBIDDEN = [
  /trusted by/i, /testimonial/i, /\b\d[\d,]*\+?\s+(users|candidates|companies|interviews)\b/i, /\bstar rating/i,
  /\baccura/i, /\blatency\b/i, /\bnatural(ness|-sounding)\b/i, /\$\s?\d/, /\bpric(e|ing)\b/i, /\bper month\b/i, /\bfree trial\b/i,
  /\b\d+(\.\d+)?\s?(ms|%)\b/i, /\bunlimited\b/i, /\bhired\b.*\bguarantee/i,
];
const NO_CONTROL = /sign[ -]?in|log[ -]?in|start interview/i;

async function scan(page: import('@playwright/test').Page, label: string) {
  const text = await page.locator('body').innerText();
  for (const re of FORBIDDEN) expect(text, `${label}: forbidden claim ${re}`).not.toMatch(re);
  const controls = await page.locator('a, button, [role="button"], [role="link"]').allInnerTexts();
  for (const c of controls) expect(c, `${label}: forbidden control "${c}"`).not.toMatch(NO_CONTROL);
  expect(await page.locator('a').allInnerTexts().then((t) => t.join(' '))).not.toMatch(NO_CONTROL);
}

test('no sign-in, no Start interview, no forbidden claims on any page or state (S7-02, TRU-02)', async ({ page }) => {
  await page.goto('/');
  await scan(page, 'landing');
  await startAsGuest(page);
  await scan(page, 'profile');
  await fillProfile(page);
  await page.getByRole('button', { name: /^Continue/ }).click();
  await scan(page, 'consent');
  await page.getByRole('button', { name: /I do not agree/ }).click();
  await scan(page, 'consent-declined');
  await acceptConsent(page);
  await scan(page, 'audio');
  await passAudioCheck(page);
  await scan(page, 'setup');
  await completeSetup(page);
  await scan(page, 'review');
  await page.getByRole('button', { name: 'Confirm set-up' }).click();
  await expect(page.getByRole('heading', { name: 'Set-up confirmed' })).toBeVisible();
  await scan(page, 'done');
});

test('Landing: honest availability, disclosure, footer build line (S9-12, UX-06)', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await expect(page.getByText('Not available in this build', { exact: true })).toHaveCount(3);
  await expect(page.getByText('Available: set-up only')).toHaveCount(1);
  await expect(page.getByText(/AI interviewer built for practice/).first()).toBeVisible();
  await expect(page.getByTestId('build-line')).toHaveText('Development build · speech, voice and AI services: simulated (fake)');
  await expect(page.getByRole('contentinfo').getByRole('button', { name: 'Delete my data' })).toHaveCount(0); // no session yet
  await expect(page.getByText(/Illustration of the three interviewer states/)).toBeVisible();
  await page.getByRole('link', { name: 'How it works' }).click();
  await expect(page).toHaveURL(/#how-it-works/);
  await startAsGuest(page);
  await expect(page.getByRole('contentinfo').getByRole('button', { name: 'Delete my data' })).toBeVisible();
});

test('disabled mode cards cannot be activated (S2-01)', async ({ page }) => {
  await fullJourneyToConsent(page);
  await acceptConsent(page);
  await passAudioCheck(page);
  const jd = page.getByRole('radio', { name: /JD interview/ });
  const company = page.getByRole('radio', { name: /Company \+ role/ });
  for (const r of [jd, company]) {
    await expect(r).toBeDisabled();
    await expect(r).toHaveAttribute('aria-disabled', 'true');
    await expect(r).not.toBeChecked();
  }
  await page.getByText(/^JD interview/).first().click({ force: true });
  await expect(jd).not.toBeChecked();
  await expect(page.getByRole('radio', { name: /Role and level/ })).toBeChecked();
  await expect(page.getByRole('group', { name: 'Interview type' }).getByText('Not available in this build', { exact: true })).toHaveCount(2);
  await expect(page.getByRole('link', { name: /JD interview|Company/ })).toHaveCount(0);
  // no voice choice in Phase 1
  await expect(page.locator('main').getByText(/voice/i)).toHaveCount(0);
});

test('progress indicator shows Interview and Report as not available and non-interactive (UX-02)', async ({ page }) => {
  await startAsGuest(page);
  const j = page.getByRole('list', { name: 'Overall progress' });
  await expect(j).toContainText('Set-up');
  await expect(j.getByText('Not available in this build')).toHaveCount(2);
  await expect(j.getByRole('button')).toHaveCount(0);
  await expect(j.getByRole('link')).toHaveCount(0);
});

test('consent notice: draft flag, retention placeholder, no invented period (NFR-05)', async ({ page }) => {
  await fullJourneyToConsent(page);
  await expect(page.getByTestId('retention-status')).toHaveText('Not yet decided');
  await expect(page.getByText('Draft notice')).toBeVisible();
  await expect(page.getByText(/not verified/)).toBeVisible();
  const text = await page.locator('main').innerText();
  expect(text).not.toMatch(/\b\d+\s*(days?|months?|years?|hours?)\b.*(kept|retain|retention)/i);
});

test('level boundary UI at 1, 3 and 6 years (DR-13 working reading)', async ({ page }) => {
  await startAsGuest(page);
  await fillProfile(page, '1');
  const cont = page.getByRole('button', { name: /^Continue/ });
  for (const [years, a, b] of [['1', 'Fresher', 'Junior'], ['3', 'Junior', 'Mid'], ['6', 'Mid', 'Senior']] as const) {
    await page.getByLabel(/Years of experience/).fill(years);
    const group = page.getByRole('group', { name: /Which level fits you best/ });
    await expect(group).toBeVisible();
    await expect(group.getByRole('radio')).toHaveCount(2);
    await expect(group.getByRole('radio', { name: new RegExp(`^${a}`) })).not.toBeChecked();
    await expect(group.getByRole('radio', { name: new RegExp(`^${b}`) })).not.toBeChecked();
    await expect(cont).toBeDisabled();
    await group.getByText(b, { exact: true }).click();
    await expect(cont).toBeEnabled();
  }
  for (const years of ['0.5', '2', '5.9', '6.5']) {
    await page.getByLabel(/Years of experience/).fill(years);
    await expect(page.getByText(/Fits your years:/)).toBeVisible();
    await expect(page.getByRole('group', { name: /Which level fits you best/ })).toHaveCount(0);
    await expect(cont).toBeEnabled();
  }
});

test('custom role is validated, trimmed and saved (S2-01)', async ({ page }) => {
  await fullJourneyToConsent(page);
  await acceptConsent(page);
  await passAudioCheck(page);
  await page.locator('#setup-role').selectOption('custom');
  await page.getByLabel(/^Your role/).fill('   ');
  await page.getByText('Mid', { exact: true }).click();
  await page.getByText('15 minutes', { exact: true }).click();
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await expect(page.getByText('Enter the role you want to practise for.').first()).toBeVisible();
  await page.getByLabel(/^Your role/).fill('  Pastry Chef  ');
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await expect(page).toHaveURL(/step=review/);
  await expect(page.locator('main')).toContainText('Pastry Chef');
  await page.getByRole('button', { name: 'Confirm set-up' }).click();
  await expect(page.getByTestId('saved-config')).toContainText('Pastry Chef');
});

test('journey ends with only honest controls (S0-01)', async ({ page }) => {
  await fullJourneyToDone(page);
  // the step navigation (completed steps) is a separate nav landmark; check the page's own actions
  const names = await page.locator('main').getByRole('button').evaluateAll((els) =>
    els.filter((e) => !e.closest('nav')).map((e) => (e as HTMLElement).innerText),
  );
  expect(names.map((n) => n.trim()).sort()).toEqual(['Change set-up', 'Delete my data'].sort());
});
