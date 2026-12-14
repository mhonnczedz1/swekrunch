import { expect, test } from '@playwright/test';
import { GALLERY_SECTIONS } from '../../src/ui/gallery/sections';

test.skip(!process.env.CI, 'Screenshot baselines are compared in CI only');

// Locator screenshots in Playwright 1.66 have no `style` option, so the same CSS is added to the page.
// The frame's sticky nav and fixed tab bar must never cover or join a section.
const style = 'nav[aria-label="Main"], nav[aria-label="Tabs"] { visibility: hidden !important }';

for (const { id } of GALLERY_SECTIONS) {
  test(`${id} looks right @screenshot`, async ({ page }) => {
    await page.goto('/gallery');
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: style });
    await expect(page.locator(`[data-section="${id}"]`)).toHaveScreenshot(`${id}.png`);
  });
}
