import { expect, type ConsoleMessage, type Page } from '@playwright/test';

export const API = 'http://localhost:8100/api/v1';

/** Synthetic data only. */
export const PERSON = { name: 'Asha Example', years: '2', role: 'Data Analyst', skill: 'SQL' };

/**
 * Collect unhandled console/page errors. The one deliberate 404 is the delete-then-verify GET
 * (the browser logs every non-2xx fetch); it is allowed only for that call.
 */
export function trackConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  let allowedVerify404s = 0;
  page.on('response', (r) => {
    if (r.status() === 404 && r.request().method() === 'GET' && /\/api\/v1\/sessions\/[0-9a-f-]{36}$/.test(r.url())) {
      allowedVerify404s += 1;
    }
  });
  page.on('console', (m: ConsoleMessage) => {
    if (m.type() !== 'error') return;
    if (/status of 404/.test(m.text()) && allowedVerify404s > 0) {
      allowedVerify404s -= 1;
      return;
    }
    errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return errors;
}

export async function startAsGuest(page: Page) {
  await page.goto('/');
  await page.getByRole('button', { name: /Start as guest/i }).click();
  await expect(page).toHaveURL(/\/setup\/?\?step=profile/);
}

export async function fillProfile(page: Page, years = PERSON.years) {
  await page.getByLabel('Name', { exact: false }).first().fill(PERSON.name);
  await page.getByText('Fresher', { exact: true }).first().click();
  await page.getByLabel(/Years of experience/).fill(years);
  await page.getByLabel(/Target roles/).fill(PERSON.role);
  await page.getByRole('button', { name: 'Add target role' }).click();
  await page.getByLabel(/Key skills/).fill(PERSON.skill);
  await page.getByRole('button', { name: 'Add skill' }).click();
}

export async function submitProfile(page: Page) {
  const btn = page.getByRole('button', { name: /^Continue/ });
  await expect(btn).toBeEnabled();
  await btn.click();
}

export async function completeProfile(page: Page, years = PERSON.years) {
  await fillProfile(page, years);
  if (years === '1' || years === '3' || years === '6') {
    await page.getByText(/^(Junior|Mid|Senior)$/).first().click();
  }
  await submitProfile(page);
  await expect(page).toHaveURL(/step=consent/);
}

export async function acceptConsent(page: Page) {
  await page.getByRole('button', { name: /I agree and continue/ }).click();
  await expect(page).toHaveURL(/step=audio/);
}

export async function passAudioCheck(page: Page) {
  await page.getByRole('button', { name: /Turn on microphone/ }).click();
  await expect(page.getByText('Microphone working: we can hear you')).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: /Play test tone/ }).click();
  await expect(page.getByText(/Tone played/)).toBeVisible();
  const cont = page.getByRole('button', { name: /^Continue/ });
  await expect(cont).toBeEnabled();
  await cont.click();
  await expect(page).toHaveURL(/step=setup/);
}

export async function completeSetup(page: Page) {
  await page.locator('#setup-role').selectOption({ label: 'Data Analyst' });
  await page.getByText('Junior', { exact: true }).click();
  await page.getByText('30 minutes', { exact: true }).click();
  await page.getByRole('button', { name: 'Review', exact: true }).click();
  await expect(page).toHaveURL(/step=review/);
}

export async function confirmSetup(page: Page) {
  await page.getByRole('button', { name: 'Confirm set-up' }).click();
  await expect(page).toHaveURL(/step=done/);
  await expect(page.getByRole('heading', { name: 'Set-up confirmed' })).toBeVisible();
}

export async function fullJourneyToConsent(page: Page) {
  await startAsGuest(page);
  await completeProfile(page);
}

export async function fullJourneyToDone(page: Page) {
  await fullJourneyToConsent(page);
  await acceptConsent(page);
  await passAudioCheck(page);
  await completeSetup(page);
  await confirmSetup(page);
}

export async function reachAudio(page: Page) {
  await fullJourneyToConsent(page);
  await acceptConsent(page);
}

export async function reachSetup(page: Page) {
  await reachAudio(page);
  await passAudioCheck(page);
}

export async function reachReview(page: Page) {
  await reachSetup(page);
  await completeSetup(page);
}

/** Replace getUserMedia / enumerateDevices before any page script runs. */
export async function mockMic(
  page: Page,
  mode: 'denied' | 'no-device' | 'silent',
  opts: { devices?: number } = {},
) {
  await page.addInitScript(
    ({ mode, devices }) => {
      const md = navigator.mediaDevices;
      md.getUserMedia = async () => {
        if (mode === 'denied') throw new DOMException('Permission denied', 'NotAllowedError');
        if (mode === 'no-device') throw new DOMException('Requested device not found', 'NotFoundError');
        const ctx = new AudioContext();
        const dest = ctx.createMediaStreamDestination();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        gain.gain.value = 0; // silence: connected, muted
        osc.connect(gain).connect(dest);
        osc.start();
        return dest.stream;
      };
      md.enumerateDevices = async () =>
        Array.from({ length: devices }, (_, i) => ({
          deviceId: `mock-${i}`, kind: 'audioinput', label: `Mock microphone ${i + 1}`, groupId: 'g',
          toJSON: () => ({}),
        })) as MediaDeviceInfo[];
    },
    { mode, devices: opts.devices ?? 1 },
  );
}

/** Count getUserMedia calls so tests can prove the microphone was never requested. */
export async function countMicRequests(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __gum: number }).__gum = 0;
    const md = navigator.mediaDevices;
    if (!md) return;
    const orig = md.getUserMedia.bind(md);
    md.getUserMedia = (c?: MediaStreamConstraints) => {
      (window as unknown as { __gum: number }).__gum += 1;
      return orig(c);
    };
  });
}

export async function micRequestCount(page: Page): Promise<number> {
  return page.evaluate(() => (window as unknown as { __gum: number }).__gum);
}

export async function sessionTokenOf(page: Page): Promise<{ id: string; token: string }> {
  const raw = await page.evaluate(() => window.sessionStorage.getItem('aip.session'));
  return JSON.parse(raw as string);
}
