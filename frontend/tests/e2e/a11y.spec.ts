import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import {
  acceptConsent, completeProfile, completeSetup, fullJourneyToConsent, fullJourneyToDone,
  passAudioCheck, reachSetup, startAsGuest, mockMic, reachAudio, fillProfile,
} from './helpers';

async function axe(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(
    bad.map((v) => `${label}: ${v.id} (${v.impact}) ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`),
  ).toEqual([]);
}

test('axe: zero serious or critical violations on every page and state (UX-05)', async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto('/');
  await axe(page, 'landing');
  await page.goto('/setup/?step=profile');
  await expect(page.getByRole('heading', { name: 'No session yet' })).toBeVisible();
  await axe(page, 'setup-no-session');

  await startAsGuest(page);
  await axe(page, 'profile-empty');
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByText('Please fix these before continuing')).toBeVisible();
  await axe(page, 'profile-errors');
  await fillProfile(page, '3');
  await expect(page.getByRole('group', { name: /Which level fits you best/ })).toBeVisible();
  await axe(page, 'profile-boundary');
  await page.getByText('Mid', { exact: true }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page).toHaveURL(/step=consent/);
  await expect(page.getByRole('button', { name: /I agree and continue/ })).toBeVisible();
  await axe(page, 'consent');
  await page.getByRole('button', { name: /I do not agree/ }).click();
  await expect(page.getByText('You chose not to continue')).toBeVisible();
  await axe(page, 'consent-declined');
  await acceptConsent(page);
  await axe(page, 'audio-idle');
  await page.getByRole('button', { name: /Turn on microphone/ }).click();
  await expect(page.getByText('Microphone working: we can hear you')).toBeVisible({ timeout: 20_000 });
  await axe(page, 'audio-granted');
  await page.getByRole('button', { name: /Play test tone/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page).toHaveURL(/step=setup/);
  await axe(page, 'setup');
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await expect(page.getByText('Please fix these before continuing')).toBeVisible();
  await axe(page, 'setup-errors');
  await completeSetup(page);
  await axe(page, 'review');
  await page.getByRole('button', { name: 'Confirm set-up' }).click();
  await expect(page.getByRole('heading', { name: 'Set-up confirmed' })).toBeVisible();
  await expect(page.getByTestId('saved-config')).toBeVisible();
  await axe(page, 'done');
  await page.getByRole('contentinfo').getByRole('button', { name: 'Delete my data' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await axe(page, 'delete-dialog');
});

test('axe: audio failure states and error states', async ({ page }) => {
  await mockMic(page, 'denied');
  await reachAudio(page);
  await page.getByRole('button', { name: /Turn on microphone/ }).click();
  await expect(page.getByTestId('mic-denied')).toBeVisible();
  await axe(page, 'audio-denied');
  await page.route('**/api/v1/consent-notice', (r) => r.abort('connectionrefused'));
  await page.goto('/setup/?step=consent');
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  await axe(page, 'consent-error-state');
});

test('document language, landmarks, one h1 per page, titles per route (UX-05)', async ({ page }) => {
  await page.goto('/');
  expect(await page.locator('html').getAttribute('lang')).toBe('en');
  await expect(page).toHaveTitle(/AI Interview Platform/);
  for (const lm of ['banner', 'main', 'contentinfo']) await expect(page.getByRole(lm as 'main')).toHaveCount(1);
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await startAsGuest(page);
  await expect(page).toHaveTitle(/Profile · Set-up · AI Interview Platform/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  await completeProfile(page);
  await expect(page).toHaveTitle(/Consent · Set-up/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
});

test('skip link is the first tab stop and moves focus to main', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to main content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#main')).toBeFocused();
});

/* ---------------- keyboard-only walk ---------------- */

async function tabTo(page: Page, target: ReturnType<Page['locator']>, max = 80) {
  for (let i = 0; i < max; i++) {
    if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Could not reach target with Tab');
}

async function chooseRadioByArrows(page: Page, groupName: RegExp, label: string) {
  const group = page.getByRole('group', { name: groupName });
  const target = group.getByRole('radio', { name: new RegExp(`^${label}`) });
  await tabTo(page, group.getByRole('radio').first());
  for (let i = 0; i < 8; i++) {
    if (await target.isChecked()) return;
    await page.keyboard.press('ArrowRight');
  }
  throw new Error(`could not choose ${label}`);
}

test('keyboard-only walk through the whole journey (UX-05)', async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto('/');
  await tabTo(page, page.getByRole('button', { name: /Start as guest/ }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/step=profile/);

  await tabTo(page, page.getByLabel(/^Name/));
  await page.keyboard.type('Asha Example');
  await chooseRadioByArrows(page, /I am a/, 'Fresher');
  await tabTo(page, page.getByLabel(/Years of experience/));
  await page.keyboard.type('2');
  await tabTo(page, page.getByLabel(/Target roles/));
  await page.keyboard.type('Data Analyst');
  await page.keyboard.press('Enter');
  await tabTo(page, page.getByLabel(/Key skills/));
  await page.keyboard.type('SQL');
  await page.keyboard.press('Enter');
  await tabTo(page, page.getByRole('button', { name: /^Continue/ }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/step=consent/);

  await tabTo(page, page.getByRole('button', { name: /I agree and continue/ }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/step=audio/);

  await tabTo(page, page.getByRole('button', { name: /Turn on microphone/ }));
  await page.keyboard.press('Enter');
  await expect(page.getByText('Microphone working: we can hear you')).toBeVisible({ timeout: 20_000 });
  await tabTo(page, page.getByRole('button', { name: /Play test tone/ }));
  await page.keyboard.press('Enter');
  await expect(page.getByText(/Tone played/)).toBeVisible();
  await tabTo(page, page.getByRole('button', { name: /^Continue/ }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/step=setup/);

  await tabTo(page, page.locator('#setup-role'));
  await page.keyboard.type('Data');
  await chooseRadioByArrows(page, /Experience level/, 'Junior');
  await chooseRadioByArrows(page, /Duration/, '30 minutes');
  await tabTo(page, page.getByRole('button', { name: 'Review', exact: true }));
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/step=review/);

  await tabTo(page, page.getByRole('button', { name: 'Confirm set-up' }));
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: 'Set-up confirmed' })).toBeVisible();

  // delete dialog by keyboard: opens, Escape closes and focus returns to the opener
  const opener = page.getByRole('contentinfo').getByRole('button', { name: 'Delete my data' });
  await tabTo(page, opener);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(opener).toBeFocused();
});

test('focus is visible on interactive controls', async ({ page }) => {
  await page.goto('/');
  await tabTo(page, page.getByRole('button', { name: /Start as guest/ }));
  const outline = await page.getByRole('button', { name: /Start as guest/ }).evaluate((el) => getComputedStyle(el).outlineStyle + ' ' + getComputedStyle(el).outlineWidth);
  expect(outline).toMatch(/solid 3px/);
  void fullJourneyToConsent; void fullJourneyToDone; void passAudioCheck; void reachSetup;
});
