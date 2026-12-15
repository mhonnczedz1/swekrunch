import { expect, test, type Page } from '@playwright/test';

const SECTION = '[data-section="hints"]';

test.describe('hints', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/gallery');
  });

  const section = (page: Page) => page.locator(SECTION);
  const press = async (page: Page, name: string) => {
    const b = section(page).getByRole('button', { name });
    await b.focus();
    await page.keyboard.press('Enter');
  };

  test('three presses show hint 1, hint 2, then the answer', async ({ page }) => {
    const s = section(page);
    await expect(s.getByText('Hint 1')).toHaveCount(0);
    await press(page, 'Need a hint?');
    await expect(s.getByText('Hint 1')).toBeVisible();
    await press(page, 'Another hint');
    await expect(s.getByText('Hint 2')).toBeVisible();
    await press(page, 'Show the answer');
    await expect(s.getByText('Answer shown')).toBeVisible();
    await expect(s.locator('[data-requests]')).toHaveAttribute('data-requests', '1,2,3');
  });

  test('after the answer the button is gone and focus is on the answer card', async ({ page }) => {
    const s = section(page);
    await press(page, 'Need a hint?');
    await press(page, 'Another hint');
    await press(page, 'Show the answer');
    await expect(s.getByRole('button', { name: /hint|answer/i })).toHaveCount(0);
    await expect(s.locator('[data-hint-card="answer"]')).toBeFocused();
  });

  test('hidden removes the button but keeps the cards', async ({ page }) => {
    const s = section(page);
    await press(page, 'Need a hint?');
    await s.getByRole('button', { name: 'Hide' }).click();
    await expect(s.getByRole('button', { name: 'Another hint' })).toHaveCount(0);
    await expect(s.getByText('Hint 1')).toBeVisible();
  });

  test('card text is 16px and uses the --ink color', async ({ page }) => {
    await press(page, 'Need a hint?');
    const text = section(page).locator('[data-hint-card="1"] p');
    const got = await text.evaluate((el) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--ink)';
      document.body.appendChild(probe);
      const ink = getComputedStyle(probe).color;
      probe.remove();
      return { size: getComputedStyle(el).fontSize, color: getComputedStyle(el).color, ink };
    });
    expect(got.size).toBe('16px');
    expect(got.color).toBe(got.ink);
  });
});
