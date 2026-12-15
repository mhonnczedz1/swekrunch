import { expect, test, type Locator } from '@playwright/test';

const WIDE = 900;

/** React stores its props on a DOM node under a `__reactProps$` key once it hydrates that node. */
async function hydrated(target: Locator) {
  await expect(async () => {
    const ok = await target.evaluate((el) => Object.keys(el).some((k) => k.startsWith('__reactProps$')));
    expect(ok).toBe(true);
  }).toPass();
}

test.describe('More tab (phone)', () => {
  test.beforeEach(async ({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= WIDE, 'the More tab is on the phone tab bar');
  });

  test('Escape closes it and focuses the summary', async ({ page }) => {
    await page.goto('/');
    const summary = page.locator('nav[aria-label="Tabs"] summary');
    await hydrated(page.locator('nav[aria-label="Tabs"] details'));
    await summary.click();
    const settings = page.getByRole('link', { name: 'Settings' });
    await expect(settings).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();
    await expect(summary).toBeFocused();
  });

  test('its listeners are gone after it closes', async ({ page }) => {
    await page.goto('/');
    const summary = page.locator('nav[aria-label="Tabs"] summary');
    await hydrated(page.locator('nav[aria-label="Tabs"] details'));
    await summary.click();
    const settings = page.getByRole('link', { name: 'Settings' });
    await expect(settings).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(settings).toBeHidden();
    const outside = page.locator('nav[aria-label="Tabs"] a').first();
    await outside.focus();
    await expect(outside).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(outside).toBeFocused();
  });

  test('a touch tap outside closes it', async ({ page }) => {
    await page.goto('/');
    await hydrated(page.locator('nav[aria-label="Tabs"] details'));
    await page.locator('nav[aria-label="Tabs"] summary').click();
    const settings = page.getByRole('link', { name: 'Settings' });
    await expect(settings).toBeVisible();
    const box = (await page.locator('main').boundingBox())!;
    await page.touchscreen.tap(box.x + box.width / 2, box.y + Math.min(box.height / 2, 200));
    await expect(settings).toBeHidden();
  });

  test('tapping the link to the current page closes it', async ({ page }) => {
    await page.goto('/settings');
    await hydrated(page.locator('nav[aria-label="Tabs"] details'));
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
    const toggle = page.locator('nav[aria-label="Main"]').getByRole('button', { name: /mode$/ });
    await hydrated(toggle);
    const before = (await html.getAttribute('data-theme')) as 'light' | 'dark';
    const after = before === 'dark' ? 'light' : 'dark';
    await toggle.click();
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
    const html = page.locator('html');
    const toggle = page.locator('nav[aria-label="Main"]').getByRole('button', { name: /mode$/ });
    await hydrated(toggle);
    const before = (await html.getAttribute('data-theme')) as 'light' | 'dark';
    await expect(toggle).toHaveText(before === 'dark' ? 'Light mode' : 'Dark mode');
    await toggle.click();
    await expect(html).toHaveAttribute('data-theme', before === 'dark' ? 'light' : 'dark');
    expect(errors).toEqual([]);
  });
});
