import { expect, test } from '@playwright/test';

import { GALLERY_SECTIONS } from '../../src/ui/gallery/sections';

// Root font size doubled (16px to 32px): nothing scrolls sideways and no button or link label is clipped.
test.describe('text at 200%', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(!info.project.name.startsWith('phone'), 'phone projects only');
    await page.goto('/gallery');
    await page.addStyleTag({ content: 'html { font-size: 32px !important }' });
  });

  test('no sideways scroll on the page', async ({ page }) => {
    // On a mobile device the layout viewport grows with wide content, so compare with the device width.
    const width = page.viewportSize()!.width;
    const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
    const over = scrollWidth - width;
    expect(over).toBeLessThanOrEqual(0);
  });

  for (const { id } of GALLERY_SECTIONS) {
    test(`no clipped buttons or links in ${id}`, async ({ page }) => {
      const clipped = await page.evaluate((sectionId) => {
        const root = document.querySelector(`[data-section="${sectionId}"]`);
        if (!root) return ['missing section'];
        return [...root.querySelectorAll<HTMLElement>('button, a')]
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => `${el.tagName} "${(el.textContent ?? '').trim().slice(0, 40)}" ${el.scrollWidth}>${el.clientWidth}`);
      }, id);
      expect(clipped).toEqual([]);
    });
  }
});
