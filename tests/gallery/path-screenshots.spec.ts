import { expect, test } from '@playwright/test';

test.skip(!process.env.CI, 'Screenshot baselines are compared in CI only');

// The frame's sticky nav, the fixed tab bar and the fixed Resume bar must never cover or join the shot.
const style =
  'nav[aria-label="Main"], nav[aria-label="Tabs"], div:has(> a[aria-label^="Resume"]) { visibility: hidden !important }';

test.beforeEach(async ({ page }) => {
  // Reduced motion pauses Swek's idle hops, so he is always standing at home when the shot is taken.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/dev/path?fixture=states');
  await page.waitForSelector('[data-path-lab][data-ready="true"]');
  await page.evaluate(() => document.fonts.ready);
  await page.addStyleTag({ content: style });
});

test('the path with every state looks right @screenshot', async ({ page }) => {
  await expect(page).toHaveScreenshot('path-states.png', { fullPage: true });
});

test('the here island looks right @screenshot', async ({ page }) => {
  const here = page.locator('section[data-here="true"]');
  await here.scrollIntoViewIfNeeded();
  await expect(page.locator('section[data-here="true"] svg[data-rendered="true"]')).toBeAttached();
  await expect(here).toHaveScreenshot('path-here.png');
});
