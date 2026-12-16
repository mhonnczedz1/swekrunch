import { expect, test, type Page } from '@playwright/test';

const SECTION = '[data-section="popover"]';

test.describe('popover', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/gallery');
  });

  const section = (page: Page) => page.locator(SECTION);
  const column = (page: Page) => section(page).locator('[data-popover-column]');
  const anchor = (page: Page, n = 0) => section(page).locator('[data-building]').nth(n);
  const pop = (page: Page) => section(page).getByRole('dialog');
  const reason = (page: Page) => section(page).locator('[data-close-reason]');

  async function openIt(page: Page, n = 0) {
    await anchor(page, n).focus();
    await page.keyboard.press('Enter');
    await expect(pop(page)).toBeVisible();
  }

  test('Enter opens it, focus lands on Resume, and the column does not scroll', async ({ page }) => {
    await column(page).evaluate((el) => (el.scrollTop = 20));
    const before = await column(page).evaluate((el) => el.scrollTop);
    await openIt(page);
    await expect(pop(page).getByRole('button', { name: 'Resume' })).toBeFocused();
    expect(await column(page).evaluate((el) => el.scrollTop)).toBe(before);
  });

  test('it lives in the top layer', async ({ page }) => {
    await openIt(page);
    expect(await pop(page).evaluate((el) => el.matches(':popover-open'))).toBe(true);
  });

  test('Esc closes it and returns focus to the anchor', async ({ page }) => {
    await openIt(page);
    await page.keyboard.press('Escape');
    await expect(pop(page)).toBeHidden();
    await expect(reason(page)).toHaveAttribute('data-close-reason', 'escape');
    await expect(anchor(page)).toBeFocused();
  });

  test('an outside tap closes it', async ({ page }) => {
    await openIt(page);
    // Tap the section heading: a corner tap can land on a frame nav link and navigate away during the exit motion.
    await section(page).getByRole('heading', { name: 'Popover' }).click();
    await expect(pop(page)).toBeHidden();
    await expect(reason(page)).toHaveAttribute('data-close-reason', 'outside');
  });

  test('30px of scroll leaves it open; 50px closes it', async ({ page }) => {
    await openIt(page);
    await column(page).evaluate((el) => (el.scrollTop += 30));
    await expect(pop(page)).toBeVisible();
    await column(page).evaluate((el) => (el.scrollTop += 20));
    await expect(pop(page)).toBeHidden();
    await expect(reason(page)).toHaveAttribute('data-close-reason', 'scroll');
  });

  test('Tab past Resume closes it with focusout', async ({ page }) => {
    await openIt(page);
    await page.keyboard.press('Tab');
    await expect(pop(page)).toBeHidden();
    await expect(reason(page)).toHaveAttribute('data-close-reason', 'focusout');
  });

  test('a window blur (focusout with no relatedTarget) leaves it open', async ({ page }) => {
    await openIt(page);
    await pop(page)
      .getByRole('button', { name: 'Resume' })
      .evaluate((el) => el.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null })));
    await expect(pop(page)).toBeVisible();
  });

  test('near the right edge it stays 12px inside the viewport', async ({ page }) => {
    await openIt(page, 2);
    const box = (await pop(page).boundingBox())!;
    const w = await page.evaluate(() => window.innerWidth);
    expect(box.x + box.width).toBeLessThanOrEqual(w - 12 + 0.5);
    expect(box.x).toBeGreaterThanOrEqual(12 - 0.5);
  });

  test('removing the anchor and resizing closes it with reason anchor', async ({ page }) => {
    await openIt(page);
    await anchor(page).evaluate((el) => el.remove());
    await page.setViewportSize({ width: 500, height: 700 });
    await expect(pop(page)).toBeHidden();
    await expect(reason(page)).toHaveAttribute('data-close-reason', 'anchor');
    expect(await section(page).locator('[popover]').evaluate((el) => el.matches(':popover-open'))).toBe(false);
  });

  test('a 200-character kicker does not widen the page at 360px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await openIt(page);
    await pop(page).locator('[data-kicker]').evaluate((el) => (el.textContent = 'x'.repeat(200)));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
