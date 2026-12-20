import { expect, test, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { acceptConsent, completeProfile, completeSetup, passAudioCheck, startAsGuest } from './helpers';

const WIDTHS = [
  { w: 1280, h: 800 },
  { w: 1024, h: 768 },
  { w: 768, h: 1024 },
  { w: 390, h: 844 },
];
const OUT = join(process.cwd(), '..', 'docs', 'phase1', 'evidence');

async function noOverflow(page: Page, label: string) {
  const { scrollWidth, innerWidth } = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
  }));
  expect(scrollWidth, `${label}: horizontal overflow (${scrollWidth} > ${innerWidth})`).toBeLessThanOrEqual(innerWidth);
}

async function shoot(page: Page, name: string, w: number) {
  await noOverflow(page, `${name}@${w}`);
  await page.evaluate(() => window.scrollTo(0, 0)); // the sticky header must not be captured mid-page
  await page.screenshot({ path: join(OUT, `${name}-${w}.png`), fullPage: true });
}

for (const { w, h } of WIDTHS) {
  test(`responsive at ${w}px: no horizontal overflow, screenshots saved (UX-04 not claimed)`, async ({ page }) => {
    test.setTimeout(120_000);
    mkdirSync(OUT, { recursive: true });
    await page.setViewportSize({ width: w, height: h });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await shoot(page, '01-landing', w);
    await startAsGuest(page);
    await shoot(page, '02-profile', w);
    await completeProfile(page, '3'.replace('3', '2'));
    await expect(page.getByRole('button', { name: /I agree and continue/ })).toBeVisible();
    await shoot(page, '03-consent', w);
    await acceptConsent(page);
    await shoot(page, '04-audio-check', w);
    await passAudioCheck(page);
    await shoot(page, '05-interview-setup', w);
    await completeSetup(page);
    await shoot(page, '06-review', w);
    await page.getByRole('button', { name: 'Confirm set-up' }).click();
    await expect(page.getByTestId('saved-config')).toBeVisible();
    await shoot(page, '07-set-up-confirmed', w);
    // touch targets of primary controls (44 px minimum)
    const small = await page.locator('main button, main select, main input:not([type=radio]):not([type=checkbox])').evaluateAll((els) =>
      els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height < 43.5; }).map((e) => e.outerHTML.slice(0, 80)),
    );
    expect(small).toEqual([]);
  });
}
