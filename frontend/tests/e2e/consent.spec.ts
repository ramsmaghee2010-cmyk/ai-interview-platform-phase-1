import { expect, test } from '@playwright/test';
import { API, countMicRequests, fullJourneyToConsent, micRequestCount, sessionTokenOf, startAsGuest } from './helpers';

test('decline path: no microphone, no audio request, nothing stored (FND-04, FND-A3)', async ({ page }) => {
  await countMicRequests(page);
  const requests: { url: string; type: string; method: string }[] = [];
  page.on('request', (r) => requests.push({ url: r.url(), type: r.resourceType(), method: r.method() }));
  await fullJourneyToConsent(page);
  await page.getByRole('button', { name: /I do not agree/ }).click();
  await expect(page.getByText('You chose not to continue')).toBeVisible();

  expect(await micRequestCount(page)).toBe(0);
  const api = requests.filter((r) => r.url.startsWith(API));
  expect(api.some((r) => /audio/i.test(r.url))).toBe(false);
  expect(requests.some((r) => r.type === 'media' || r.type === 'websocket' || r.type === 'eventsource')).toBe(false);
  expect(api.some((r) => r.url.endsWith('/consent') && r.method === 'POST')).toBe(true);

  // server state: declined, no audio check stored
  const { id, token } = await sessionTokenOf(page);
  const s = await (await page.request.get(`${API}/sessions/${id}`, { headers: { Authorization: `Bearer ${token}` } })).json();
  expect(s.consent.status).toBe('declined');
  expect(s.audio_check).toBeNull();

  // everything after consent stays blocked: a direct jump returns to consent, still no mic
  await page.goto('/setup/?step=audio');
  await expect(page).toHaveURL(/step=consent/);
  await page.goto('/setup/?step=setup');
  await expect(page).toHaveURL(/step=consent/);
  expect(await micRequestCount(page)).toBe(0);
  const gate = await page.request.post(`${API}/sessions/${id}/audio-check`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { permission_granted: true, input_level_detected: true, speaker_test_played: true },
  });
  expect(gate.status()).toBe(409);
  expect((await gate.json()).error.code).toBe('CONSENT_REQUIRED');
});

test('direct ?step= jump to the audio check before consent redirects to consent (FND-A3)', async ({ page }) => {
  await countMicRequests(page);
  await fullJourneyToConsent(page);
  await page.goto('/setup/?step=audio');
  await expect(page).toHaveURL(/step=consent/);
  await expect(page.getByRole('heading', { name: 'Before you start' })).toBeVisible();
  expect(await micRequestCount(page)).toBe(0);
  await expect(page.getByRole('button', { name: /Turn on microphone/ })).toHaveCount(0);
});

test('jumping ahead on a brand-new session never reaches the audio check', async ({ page }) => {
  await countMicRequests(page);
  await startAsGuest(page);
  for (const step of ['audio', 'setup', 'review', 'done']) {
    await page.goto(`/setup/?step=${step}`);
    await expect(page).toHaveURL(/step=(profile|consent)/);
    await expect(page.getByRole('button', { name: /Turn on microphone/ })).toHaveCount(0);
  }
  expect(await micRequestCount(page)).toBe(0);
});

test('invalid ?step= value falls back to the first step', async ({ page }) => {
  await startAsGuest(page);
  await page.goto('/setup/?step=%3Cscript%3E');
  await expect(page).toHaveURL(/step=profile/);
});

test('the microphone is only requested on an explicit click, after consent', async ({ page }) => {
  await countMicRequests(page);
  await fullJourneyToConsent(page);
  await page.getByRole('button', { name: /I agree and continue/ }).click();
  await expect(page).toHaveURL(/step=audio/);
  await page.waitForTimeout(500);
  expect(await micRequestCount(page)).toBe(0); // reaching the step does not open the mic
  await page.getByRole('button', { name: /Turn on microphone/ }).click();
  await expect(page.getByText('Microphone working: we can hear you')).toBeVisible({ timeout: 20_000 });
  expect(await micRequestCount(page)).toBe(1);
});
