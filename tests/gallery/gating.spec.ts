import { expect, test } from '@playwright/test';
import { COLOR_TOKENS } from '../../src/ui/tokens';
import { GALLERY_SECTIONS } from '../../src/ui/gallery/sections';

test.describe('gallery', () => {
  test.beforeEach(async ({ page }) => {
    const res = await page.goto('/gallery');
    expect(res?.status()).toBe(200);
  });

  test('shows the heading and one section per entry, in order', async ({ page }) => {
    await expect(page.getByRole('heading', { level: 1, name: 'Component gallery' })).toBeVisible();
    const ids = await page.locator('[data-section]').evaluateAll((els) => els.map((e) => e.getAttribute('data-section')));
    expect(ids).toEqual(GALLERY_SECTIONS.map((s) => s.id));
    expect(GALLERY_SECTIONS[0].id).toBe('tokens');
  });

  test('tokens: one swatch per color token with its resolved value', async ({ page }) => {
    const section = page.locator('[data-section="tokens"]');
    const swatches = section.locator('[data-token]');
    await expect(swatches).toHaveCount(COLOR_TOKENS.length);
    for (const name of COLOR_TOKENS) {
      const sw = section.locator(`[data-token="${name}"]`);
      await expect(sw).toContainText(name);
      const value = await page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
      expect(value).not.toBe('');
      await expect(sw.locator('[data-value]')).toHaveText(value);
    }
  });

  test('tokens: 324px content box on a 360px phone', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.startsWith('phone'), 'phone projects only');
    await page.setViewportSize({ width: 360, height: 740 });
    const w = await page.locator('[data-section="tokens"]').evaluate((el) => {
      const s = getComputedStyle(el);
      return el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
    });
    expect(w).toBe(324);
  });
});
