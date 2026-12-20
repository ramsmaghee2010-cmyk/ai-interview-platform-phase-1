import { expect, test } from '@playwright/test';
import { mockMic, reachAudio } from './helpers';

async function expectBlocked(page: import('@playwright/test').Page) {
  await expect(page.getByRole('button', { name: /^Continue/ })).toBeDisabled();
  await page.waitForTimeout(300);
  await expect(page).toHaveURL(/step=audio/);
}

test('permission denied shows its own fix and blocks progress (FND-03)', async ({ page }) => {
  await mockMic(page, 'denied');
  await reachAudio(page);
  await page.getByRole('button', { name: /Turn on microphone/ }).click();
  await expect(page.getByTestId('mic-denied')).toBeVisible();
  await expect(page.getByTestId('mic-no-device')).toHaveCount(0);
  await expect(page.getByTestId('mic-silent')).toHaveCount(0);
  await expectBlocked(page);
});

test('no device shows its own fix and blocks progress (FND-03)', async ({ page }) => {
  await mockMic(page, 'no-device');
  await reachAudio(page);
  await page.getByRole('button', { name: /Turn on microphone/ }).click();
  await expect(page.getByTestId('mic-no-device')).toBeVisible();
  await expect(page.getByTestId('mic-denied')).toHaveCount(0);
  await expectBlocked(page);
});

test('muted / no signal shows its own fix and blocks progress (FND-03)', async ({ page }) => {
  await mockMic(page, 'silent', { devices: 1 });
  await reachAudio(page);
  await page.getByRole('button', { name: /Turn on microphone/ }).click();
  await expect(page.getByTestId('mic-silent')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('mic-wrong-device')).toHaveCount(0); // only one device: no wrong-device hint
  await page.getByRole('button', { name: /Play test tone/ }).click();
  await expect(page.getByText(/Tone played/)).toBeVisible();
  await expectBlocked(page); // speaker played, but no input detected
});

test('wrong device: a separate hint appears when several inputs exist (FND-03)', async ({ page }) => {
  await mockMic(page, 'silent', { devices: 2 });
  await reachAudio(page);
  await page.getByRole('button', { name: /Turn on microphone/ }).click();
  await expect(page.getByTestId('mic-silent')).toBeVisible({ timeout: 15_000 });
  await expect(page.getByTestId('mic-wrong-device')).toBeVisible();
  await expect(page.getByLabel('Input device')).toBeVisible();
  await expectBlocked(page);
});

test('live meter, device selector and speaker test work with the fake device (FND-03)', async ({ page }) => {
  await reachAudio(page);
  await page.getByRole('button', { name: /Turn on microphone/ }).click();
  await expect(page.getByRole('meter', { name: 'Microphone input level' })).toBeVisible();
  await expect(page.getByLabel('Input device')).toBeVisible();
  await expect(page.getByText('Microphone working: we can hear you')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole('button', { name: /^Continue/ })).toBeDisabled(); // speaker test not yet played
  await page.getByRole('button', { name: /Play test tone/ }).click();
  await expect(page.getByRole('button', { name: /^Continue/ })).toBeEnabled();
});

test('tracks stop when leaving the step', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __tracks: MediaStreamTrack[] }).__tracks = [];
    const md = navigator.mediaDevices;
    const orig = md.getUserMedia.bind(md);
    md.getUserMedia = async (c?: MediaStreamConstraints) => {
      const s = await orig(c);
      (window as unknown as { __tracks: MediaStreamTrack[] }).__tracks.push(...s.getTracks());
      return s;
    };
  });
  await reachAudio(page);
  await page.getByRole('button', { name: /Turn on microphone/ }).click();
  await expect(page.getByText('Microphone working: we can hear you')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Play test tone/ }).click();
  await page.getByRole('button', { name: /^Continue/ }).click();
  await expect(page).toHaveURL(/step=setup/);
  const states = await page.evaluate(() => (window as unknown as { __tracks: MediaStreamTrack[] }).__tracks.map((t) => t.readyState));
  expect(states.length).toBeGreaterThan(0);
  expect(states.every((s) => s === 'ended')).toBe(true);
});
