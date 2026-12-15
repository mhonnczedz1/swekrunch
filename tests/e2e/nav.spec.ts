import { expect, test } from '@playwright/test';

const WIDE = 900;

test.describe('More tab (phone)', () => {
  test.beforeEach(async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= WIDE, 'the More tab is on the phone tab bar');
  });

  test('Escape closes it and focuses the summary', async ({ page }) => {
    await page.goto('/');
    const summary = page.locator('nav[aria-label="Tabs"] summary');
    await summary.click();
    const settings = page.getByRole('link', { name: 'Settings' });
    await expect(settings).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();
    await expect(summary).toBeFocused();
  });

  test('a tap outside closes it', async ({ page }) => {
    await page.goto('/');
    await page.locator('nav[aria-label="Tabs"] summary').click();
    const settings = page.getByRole('link', { name: 'Settings' });
    await expect(settings).toBeVisible();
    const box = (await page.locator('main').boundingBox())!;
    await page.mouse.click(box.x + box.width / 2, box.y + Math.min(box.height / 2, 200));
    await expect(settings).toBeHidden();
  });

  test('tapping the link to the current page closes it', async ({ page }) => {
    await page.goto('/settings');
    await page.locator('nav[aria-label="Tabs"] summary').click();
    const settings = page.locator('nav[aria-label="Tabs"] details').getByRole('link', { name: 'Settings' });
    await settings.click();
    await expect(settings).toBeHidden();
    await expect(page).toHaveURL(/\/settings$/);
  });

  test('the summary is current on a More page only', async ({ page }) => {
    const summary = page.locator('nav[aria-label="Tabs"] summary');
    await page.goto('/settings');
    await expect(summary).toHaveAttribute('aria-current', 'true');
    await page.goto('/');
    await expect(summary).not.toHaveAttribute('aria-current');
  });
});
