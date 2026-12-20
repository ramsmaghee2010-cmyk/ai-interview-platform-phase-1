import { expect, test } from '@playwright/test';
import { fullJourneyToDone, trackConsoleErrors } from './helpers';

test('full journey from Landing to Set-up confirmed, then delete my data (S0-01..S7-06)', async ({ page }) => {
  const errors = trackConsoleErrors(page);
  await fullJourneyToDone(page);

  const cfg = page.getByTestId('saved-config');
  await expect(cfg).toContainText('Data Analyst');
  await expect(cfg).toContainText('Junior');
  await expect(cfg).toContainText('30 minutes');
  await expect(page.getByTestId('build-status-panel')).toContainText('not part of this build yet');
  // the status panel is not a control
  await expect(page.getByTestId('build-status-panel').getByRole('button')).toHaveCount(0);
  await expect(page.getByRole('button', { name: /start interview/i })).toHaveCount(0);

  // FND-A1 counter exists, holds no PII (DD-21; FND-A1 is not claimed)
  const counter = await page.evaluate(() => (window as unknown as { __AIP_COUNTER__: unknown }).__AIP_COUNTER__);
  expect(JSON.stringify(counter)).not.toContain('Asha');
  expect((counter as { steps: number }).steps).toBeGreaterThanOrEqual(5);

  // Change set-up -> confirm again creates a new interview record (DD-19)
  await page.getByRole('button', { name: 'Change set-up' }).click();
  await expect(page).toHaveURL(/step=setup/);
  await page.getByText('45 minutes', { exact: true }).click();
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm set-up' }).click();
  await expect(page.getByTestId('saved-config')).toContainText('45 minutes');

  // Delete my data (footer), confirm dialog, delete-then-verify
  await page.getByRole('contentinfo').getByRole('button', { name: 'Delete my data' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Delete my data' }).click();
  await expect(page).toHaveURL(/localhost:3100\/$/);
  await expect(page.getByText(/Your data was deleted and we checked/)).toBeVisible();
  await expect(page.getByRole('contentinfo').getByRole('button', { name: 'Delete my data' })).toHaveCount(0);

  expect(errors, `console errors: ${errors.join(' | ')}`).toEqual([]);
});
