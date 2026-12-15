import { expect, test, type Page } from '@playwright/test';

const SECTION = '[data-section="tabs"]';

test.describe('tabs', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/gallery');
  });

  const section = (page: Page) => page.locator(SECTION);
  const tab = (page: Page, name: string) => section(page).getByRole('tab', { name, exact: true });
  const panel = (page: Page) => section(page).getByRole('tabpanel');
  const count = (page: Page) => section(page).locator('[data-change-count]');

  test('starts on Pseudo with correct roles', async ({ page }) => {
    await expect(section(page).getByRole('tablist', { name: 'Example language' })).toBeVisible();
    await expect(tab(page, 'Pseudo')).toHaveAttribute('aria-selected', 'true');
    await expect(tab(page, 'Pseudo')).toHaveAttribute('tabindex', '0');
    await expect(tab(page, 'Go')).toHaveAttribute('tabindex', '-1');
    await expect(panel(page)).toHaveAttribute('tabindex', '0');
    const id = await tab(page, 'Pseudo').getAttribute('id');
    await expect(panel(page)).toHaveAttribute('aria-labelledby', id!);
    await expect(tab(page, 'Pseudo')).toHaveAttribute('aria-controls', (await panel(page).getAttribute('id'))!);
  });

  test('click selects, shows the panel, counts once', async ({ page }) => {
    await tab(page, 'Go').click();
    await expect(tab(page, 'Go')).toHaveAttribute('aria-selected', 'true');
    await expect(panel(page)).toContainText('Go panel');
    await expect(count(page)).toHaveAttribute('data-change-count', '1');
    await tab(page, 'Go').click();
    await expect(count(page)).toHaveAttribute('data-change-count', '1');
  });

  test('keyboard: arrows wrap, Home and End, focus follows', async ({ page }) => {
    await tab(page, 'Go').click();
    await page.keyboard.press('ArrowRight');
    await expect(tab(page, 'Pseudo')).toBeFocused();
    await expect(tab(page, 'Pseudo')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('End');
    await expect(tab(page, 'Go')).toBeFocused();
    await expect(tab(page, 'Go')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Home');
    await expect(tab(page, 'Pseudo')).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(tab(page, 'Go')).toBeFocused();
  });

  test('controlled: the store button selects Python without counting', async ({ page }) => {
    await section(page).getByRole('button', { name: 'Set from store: Python' }).click();
    await expect(tab(page, 'Python')).toHaveAttribute('aria-selected', 'true');
    await expect(panel(page)).toContainText('Python panel');
    await expect(count(page)).toHaveAttribute('data-change-count', '0');
  });

  test('no storage writes', async ({ page }) => {
    const before = await page.evaluate(() => localStorage.length);
    await tab(page, 'Go').click();
    await tab(page, 'Python').click();
    await page.keyboard.press('ArrowRight');
    expect(await page.evaluate(() => localStorage.length)).toBe(before);
  });

  test('no motion on a switch', async ({ page }) => {
    await tab(page, 'JavaScript').click();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });

  test('Alt, Meta, Ctrl, and Shift with an arrow leave the tab alone and are not prevented', async ({ page }) => {
    await tab(page, 'Go').click();
    for (const mod of ['Alt', 'Meta', 'Control', 'Shift']) {
      const prevented = await tab(page, 'Go').evaluate((el, m) => {
        const e = new KeyboardEvent('keydown', {
          key: 'ArrowRight',
          bubbles: true,
          cancelable: true,
          altKey: m === 'Alt',
          metaKey: m === 'Meta',
          ctrlKey: m === 'Control',
          shiftKey: m === 'Shift',
        });
        el.dispatchEvent(e);
        return e.defaultPrevented;
      }, mod);
      expect(prevented).toBe(false);
      await expect(tab(page, 'Go')).toHaveAttribute('aria-selected', 'true');
    }
    await tab(page, 'Go').focus();
    await page.keyboard.press('Alt+ArrowRight');
    await expect(tab(page, 'Go')).toHaveAttribute('aria-selected', 'true');
  });

  test('under dir=rtl ArrowRight moves to the previous tab and ArrowLeft to the next', async ({ page }) => {
    await section(page).evaluate((el) => el.setAttribute('dir', 'rtl'));
    await tab(page, 'Python').click();
    await page.keyboard.press('ArrowRight');
    await expect(tab(page, 'Pseudo')).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowLeft');
    await expect(tab(page, 'Python')).toHaveAttribute('aria-selected', 'true');
  });

  test('a 200-character tab label does not widen the page at 360px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await tab(page, 'Go').evaluate((el) => (el.textContent = 'x'.repeat(200)));
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});
