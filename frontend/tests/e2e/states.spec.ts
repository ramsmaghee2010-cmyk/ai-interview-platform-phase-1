import { expect, test } from '@playwright/test';
import { acceptConsent, completeProfile, fullJourneyToConsent, passAudioCheck, startAsGuest } from './helpers';

const API_GLOB = '**/api/v1/**';
const ENVELOPE_500 = {
  error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side. Please try again.', recoverable: true, retry_after_s: 5, field: null },
};

test('backend down: Landing shows a designed error and recovers on retry (S8-06)', async ({ page }) => {
  await page.route(API_GLOB, (r) => r.abort('connectionrefused'));
  await page.goto('/');
  await expect(page.getByTestId('build-line')).toContainText('Build status unavailable');
  await page.getByRole('button', { name: /Start as guest/ }).click();
  await expect(page.getByRole('alert').filter({ hasText: /couldn.t reach the server/ })).toBeVisible();
  await expect(page).toHaveURL(/localhost:3100\/$/);
  await page.unroute(API_GLOB);
  await page.getByRole('button', { name: /Start as guest/ }).click();
  await expect(page).toHaveURL(/step=profile/);
});

test('5xx on the consent notice shows an error state with retry (S8-06)', async ({ page }) => {
  await fullJourneyToConsent(page);
  await page.route('**/api/v1/consent-notice', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify(ENVELOPE_500) }));
  await page.reload();
  await expect(page.getByRole('alert').filter({ hasText: /went wrong on our side/ })).toBeVisible();
  await page.unroute('**/api/v1/consent-notice');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('button', { name: /I agree and continue/ })).toBeVisible();
});

test('5xx on roles shows an error state with retry (S2-01)', async ({ page }) => {
  await fullJourneyToConsent(page);
  await acceptConsent(page);
  await passAudioCheck(page);
  await page.route('**/api/v1/roles', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify(ENVELOPE_500) }));
  await page.reload();
  await expect(page.getByRole('alert').filter({ hasText: /went wrong on our side/ })).toBeVisible();
  await page.unroute('**/api/v1/roles');
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.locator('#setup-role')).toBeVisible();
});

test('backend down while loading the session shows an error state with retry', async ({ page }) => {
  await fullJourneyToConsent(page);
  await page.route(/\/api\/v1\/sessions\/[0-9a-f-]{36}$/, (r) => r.abort('connectionrefused'));
  await page.reload();
  await expect(page.getByRole('heading', { name: /couldn.t load your session/ })).toBeVisible();
  await page.unroute(/\/api\/v1\/sessions\/[0-9a-f-]{36}$/);
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible();
});

test('slow network shows the loading state (S8-06)', async ({ page }) => {
  await fullJourneyToConsent(page);
  await page.route('**/api/v1/consent-notice', async (r) => {
    await new Promise((res) => setTimeout(res, 2000));
    await r.continue();
  });
  await page.reload();
  await expect(page.locator('[aria-busy="true"]').first()).toBeVisible();
  await expect(page.getByRole('button', { name: /I agree and continue/ })).toBeVisible({ timeout: 15_000 });
});

test('empty state: /setup without a session offers a way to start (S8-06)', async ({ page }) => {
  await page.goto('/setup/?step=profile');
  await expect(page.getByRole('heading', { name: 'No session yet' })).toBeVisible();
  await page.getByRole('button', { name: 'Start as guest' }).click();
  await expect(page.getByRole('heading', { name: 'Tell us about you' })).toBeVisible();
});

test('server validation error is shown against the field', async ({ page }) => {
  await startAsGuest(page);
  await page.route(/\/profile$/, (r) =>
    r.fulfill({
      status: 422, contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'VALIDATION_FAILED', message: 'Name contains characters we cannot accept.', recoverable: true, retry_after_s: null, field: 'name' } }),
    }),
  );
  await page.getByLabel(/^Name/).fill('Asha Example');
  await page.getByText('Fresher', { exact: true }).first().click();
  await page.getByLabel(/Years of experience/).fill('2');
  await page.getByLabel(/Target roles/).fill('Data Analyst');
  await page.getByRole('button', { name: 'Add target role' }).click();
  await page.getByLabel(/Key skills/).fill('SQL');
  await page.getByRole('button', { name: 'Add skill' }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByText('Name contains characters we cannot accept.').first()).toBeVisible();
  await expect(page.getByLabel(/^Name/)).toHaveAttribute('aria-invalid', 'true');
});

test('client validation: error summary receives focus and links to fields', async ({ page }) => {
  await startAsGuest(page);
  await page.getByRole('button', { name: /^Continue/ }).click();
  const summary = page.getByRole('alert').filter({ hasText: 'Please fix these before continuing' });
  await expect(summary).toBeVisible();
  await expect(page.locator('div[tabindex="-1"]').filter({ hasText: 'Please fix these' }).first()).toBeFocused();
  await summary.getByRole('link', { name: /Enter your name/ }).click();
  await expect(page.getByLabel(/^Name/)).toBeFocused();
});

test('years validation rejects more than one decimal place', async ({ page }) => {
  await startAsGuest(page);
  await page.getByLabel(/Years of experience/).fill('2.55');
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page.getByText('Use at most one decimal place').first()).toBeVisible();
  await completeProfile(page, '2').catch(() => undefined);
});
