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

test.describe('Theme toggle (desktop)', () => {
  test.beforeEach(async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) < WIDE, 'the toggle is in the desktop Main nav');
  });

  test('the Main nav has one toggle', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('nav[aria-label="Main"]').getByRole('button', { name: /^(Dark|Light) mode$/ })).toHaveCount(1);
  });

  test('a click flips data-theme, survives a reload, and ignores a later system change', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    const before = (await html.getAttribute('data-theme')) as 'light' | 'dark';
    const after = before === 'dark' ? 'light' : 'dark';
    await page.locator('nav[aria-label="Main"]').getByRole('button', { name: /mode$/ }).click();
    await expect(html).toHaveAttribute('data-theme', after);

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', after);

    await page.emulateMedia({ colorScheme: before });
    await expect(html).toHaveAttribute('data-theme', after);
  });

  test('loading / logs no console error', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto('/');
    await expect(page.locator('nav[aria-label="Main"]').getByRole('button', { name: /mode$/ })).toBeVisible();
    expect(errors).toEqual([]);
  });
});
