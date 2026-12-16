import { expect, test, type Page } from '@playwright/test';

const SECTION = '[data-section="feedback-dialog"]';

test.describe('feedback dialog and sheet', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/gallery');
  });

  const section = (page: Page) => page.locator(SECTION);
  const check = (page: Page) => section(page).getByRole('button', { name: 'Check' });
  const dialog = (page: Page) => page.getByRole('dialog', { name: 'Not quite.' });
  async function openIt(page: Page) {
    await check(page).click();
    await expect(dialog(page)).toBeVisible();
    // Measure at rest, after the opening motion.
    await expect.poll(() => dialog(page).locator('[data-sheet-panel]').evaluate((el) => el.getAnimations().length)).toBe(0);
  }

  test('opening focuses the action button and labels the dialog', async ({ page }) => {
    await openIt(page);
    await expect(dialog(page).getByRole('button', { name: 'Try again' })).toBeFocused();
  });

  test('focus stays inside the dialog', async ({ page }) => {
    await openIt(page);
    await page.evaluate(() => {
      const w = window as unknown as { __focus: (Element | null)[] };
      w.__focus = [];
      document.addEventListener('focusin', (e) => w.__focus.push(e.target as Element));
    });
    for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
    for (let i = 0; i < 6; i++) await page.keyboard.press('Shift+Tab');
    const result = await page.evaluate(() => {
      const w = window as unknown as { __focus: Element[] };
      const dlg = document.querySelector('dialog[open]')!;
      return {
        count: w.__focus.length,
        outside: w.__focus.filter((el) => !dlg.contains(el)).length,
        last: dlg.contains(document.activeElement),
      };
    });
    expect(result.count).toBeGreaterThan(0);
    expect(result.outside).toBe(0);
    expect(result.last).toBe(true);
  });

  test('Esc closes without advancing and returns focus', async ({ page }) => {
    await openIt(page);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(section(page).locator('[data-dismissed="1"]')).toHaveCount(1);
    await expect(section(page).locator('[data-advanced="0"]')).toHaveCount(1);
    await expect(check(page)).toBeFocused();
  });

  test('a backdrop tap closes; a drag from the message to the backdrop does not', async ({ page }) => {
    await openIt(page);
    const msg = await dialog(page).locator('p').first().boundingBox();
    await page.mouse.move(msg!.x + 5, msg!.y + 5);
    await page.mouse.down();
    await page.mouse.move(5, 5);
    await page.mouse.up();
    await expect(dialog(page)).toBeVisible();

    await page.mouse.click(5, 5);
    await expect(dialog(page)).toBeHidden();
    await expect(section(page).locator('[data-advanced="0"]')).toHaveCount(1);
    await expect(check(page)).toBeFocused();
  });

  test('the action advances; with the opener gone focus lands on main', async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await section(page).getByRole('checkbox', { name: /remove check/i }).check();
    await openIt(page);
    await dialog(page).getByRole('button', { name: 'Try again' }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(section(page).locator('[data-advanced="1"]')).toHaveCount(1);
    await expect(page.locator('main')).toBeFocused();
    expect(errors).toEqual([]);
  });

  test('layout: phone sheet is bottom-anchored full width; wide is a centered dialog', async ({ page }) => {
    await page.setViewportSize({ width: 639, height: 800 });
    await openIt(page);
    let box = (await dialog(page).locator('[data-sheet-panel]').boundingBox())!;
    expect(Math.round(box.y + box.height)).toBe(800);
    expect(Math.round(box.width)).toBe(639);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();

    await page.setViewportSize({ width: 640, height: 800 });
    await openIt(page);
    box = (await dialog(page).locator('[data-sheet-panel]').boundingBox())!;
    expect(Math.abs(box.x - (640 - box.x - box.width))).toBeLessThanOrEqual(1);
    expect(Math.abs(box.width - Math.min(520, 640 - 48))).toBeLessThanOrEqual(1);
  });

  test('text at 200% still fits and the body scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addStyleTag({ content: 'html { font-size: 32px }' });
    await openIt(page);
    const fits = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    expect(fits).toBe(true);
    const btn = (await dialog(page).getByRole('button', { name: 'Try again' }).boundingBox())!;
    expect(btn.x).toBeGreaterThanOrEqual(0);
    expect(btn.y).toBeGreaterThanOrEqual(0);
    expect(btn.x + btn.width).toBeLessThanOrEqual(390);
    expect(btn.y + btn.height).toBeLessThanOrEqual(844);
    const body = dialog(page).locator('[data-sheet-body]');
    const m = await body.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight }));
    expect(m.sh).toBeGreaterThan(m.ch);
    await body.evaluate((el) => (el.scrollTop = 40));
    expect(await body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  });

  test('the sheet rises above the on-screen keyboard', async ({ page }, testInfo) => {
    test.skip(!testInfo.project.name.startsWith('phone'), 'phone projects only');
    await section(page).getByRole('button', { name: 'Open sheet' }).click();
    const panel = page.locator('dialog[open] [data-sheet-panel]');
    await expect(panel).toBeVisible();
    await page.evaluate(() => {
      const vv = window.visualViewport!;
      Object.defineProperty(vv, 'height', { configurable: true, get: () => window.innerHeight - 300 });
      vv.dispatchEvent(new Event('resize'));
    });
    await expect
      .poll(async () => {
        const b = (await panel.boundingBox())!;
        const vh = await page.evaluate(() => window.innerHeight);
        return Math.round(vh - (b.y + b.height));
      })
      .toBe(300);
  });

  test('the art wrapper is hidden from assistive tech', async ({ page }) => {
    await openIt(page);
    await expect(dialog(page).locator('[data-art]')).toHaveAttribute('aria-hidden', 'true');
  });

  test('focus returns to an opener that never took focus (Safari-style click)', async ({ page }) => {
    // Pointer events on a blurred button: nothing focuses it, as in Safari.
    await check(page).evaluate((el) => {
      el.addEventListener('mousedown', (e) => e.preventDefault()); // no focus on press
    });
    await check(page).scrollIntoViewIfNeeded();
    const box = (await check(page).boundingBox())!;
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(dialog(page)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await expect(check(page)).toBeFocused();
  });

  test('an unfocused opener that is then removed falls back to main', async ({ page }) => {
    await section(page).getByRole('checkbox', { name: /remove check/i }).check();
    await check(page).evaluate((el) => el.addEventListener('mousedown', (e) => e.preventDefault()));
    await check(page).scrollIntoViewIfNeeded();
    const box = (await check(page).boundingBox())!;
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await expect(dialog(page)).toBeVisible();
    await dialog(page).getByRole('button', { name: 'Try again' }).click();
    await expect(dialog(page)).toBeHidden();
    await expect(page.locator('main')).toBeFocused();
  });
});
