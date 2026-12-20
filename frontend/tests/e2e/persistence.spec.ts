import { expect, test } from '@playwright/test';
import { API, acceptConsent, completeProfile, fullJourneyToConsent, PERSON, sessionTokenOf, startAsGuest, trackConsoleErrors } from './helpers';

test('refresh keeps entered data and the session (S8-07, FND-A4)', async ({ page }) => {
  await startAsGuest(page);
  await page.getByLabel(/^Name/).fill('Asha Example');
  await page.getByLabel(/Years of experience/).fill('4.5');
  await page.reload();
  await expect(page.getByLabel(/^Name/)).toHaveValue('Asha Example');
  await expect(page.getByLabel(/Years of experience/)).toHaveValue('4.5');
  // after saving the profile, a refresh on a later step keeps the step and the saved server data
  await completeProfile(page, '2');
  await page.reload();
  await expect(page).toHaveURL(/step=consent/);
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible();
});

test('browser back keeps entered data (S8-07)', async ({ page }) => {
  await fullJourneyToConsent(page);
  await page.goBack();
  await expect(page).toHaveURL(/step=profile/);
  await expect(page.getByLabel(/^Name/)).toHaveValue(PERSON.name);
  await expect(page.getByRole('list', { name: /Target roles, added/ })).toContainText(PERSON.role);
  await page.goForward();
  await expect(page).toHaveURL(/step=consent/);
});

test('two tabs stay independent (sessionStorage per tab)', async ({ context }) => {
  const a = await context.newPage();
  const b = await context.newPage();
  await startAsGuest(a);
  await a.getByLabel(/^Name/).fill('Tab A Person');
  await startAsGuest(b);
  await b.getByLabel(/^Name/).fill('Tab B Person');
  const sa = await sessionTokenOf(a);
  const sb = await sessionTokenOf(b);
  expect(sa.id).not.toEqual(sb.id);
  await a.reload();
  await b.reload();
  await expect(a.getByLabel(/^Name/)).toHaveValue('Tab A Person');
  await expect(b.getByLabel(/^Name/)).toHaveValue('Tab B Person');
});

test('a session deleted elsewhere is detected on load with a clear message (S8-07)', async ({ page }) => {
  await startAsGuest(page);
  const { id, token } = await sessionTokenOf(page);
  const del = await page.request.delete(`${API}/sessions/${id}/data`, { headers: { Authorization: `Bearer ${token}` } });
  expect(del.status()).toBe(204);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'No session yet' })).toBeVisible();
  await expect(page.getByText(/previous session has ended or was deleted/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start as guest' })).toBeVisible();
});

test('storage unavailable: falls back to memory with a visible notice', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new DOMException('denied', 'SecurityError');
      },
    });
  });
  await startAsGuest(page);
  await expect(page.getByText('Browser storage is unavailable')).toBeVisible();
  await page.getByLabel(/^Name/).fill('Asha Example');
  await expect(page.getByLabel(/^Name/)).toHaveValue('Asha Example');
  expect(errors.filter((e) => !/sessionStorage|denied/.test(e)), errors.join(' | ')).toEqual([]);
});

test('declined consent can be reversed (DD-18) and survives refresh', async ({ page }) => {
  await fullJourneyToConsent(page);
  await page.getByRole('button', { name: /I do not agree/ }).click();
  await expect(page.getByText('You chose not to continue')).toBeVisible();
  await page.reload();
  await expect(page.getByText('You chose not to continue')).toBeVisible();
  await acceptConsent(page);
});
