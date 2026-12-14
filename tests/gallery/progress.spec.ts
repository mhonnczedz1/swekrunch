import { expect, test, type Page } from '@playwright/test';

const SECTION = '[data-section="progress"]';

test.describe('progress', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/gallery');
  });

  const section = (page: Page) => page.locator(SECTION);
  const header = (page: Page) => section(page).getByRole('list', { name: 'Lesson progress' });
  const buttons = (page: Page) => header(page).getByRole('button');

  test('header bar has 9 segments', async ({ page }) => {
    await expect(header(page).getByRole('listitem')).toHaveCount(9);
    await expect(buttons(page)).toHaveCount(9);
  });

  test('clicking the third segment jumps to index 2', async ({ page }) => {
    await buttons(page).nth(2).click();
    await expect(section(page).locator('[data-last-jump]')).toHaveAttribute('data-last-jump', '2');
  });

  test('segment buttons are at least 24px tall and named', async ({ page }) => {
    for (let i = 0; i < 9; i++) {
      const box = await buttons(page).nth(i).boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(24);
    }
    await expect(buttons(page).nth(2)).toHaveAccessibleName('Step 3 of 9, Explain, done');
  });

  test('now segment has aria-current step', async ({ page }) => {
    await expect(header(page).locator('[aria-current="step"]')).toHaveCount(1);
    await expect(buttons(page).nth(3)).toHaveAttribute('aria-current', 'step');
  });

  test('card bar has no buttons', async ({ page }) => {
    const card = section(page).getByRole('list', { name: 'Card progress' });
    await expect(card.getByRole('listitem')).toHaveCount(9);
    await expect(card.getByRole('button')).toHaveCount(0);
  });

  test('progress bar value and fill width', async ({ page }) => {
    const bar = section(page).getByRole('progressbar');
    await expect(bar).toHaveAttribute('aria-valuenow', '8');
    await expect(bar).toHaveAttribute('aria-valuemax', '14');
    await expect(bar).toHaveAttribute('aria-valuemin', '0');
    const { track, fill } = await bar.evaluate((el) => ({
      track: el.clientWidth,
      fill: (el.firstElementChild as HTMLElement).getBoundingClientRect().width,
    }));
    expect(Math.abs(fill - track * (8 / 14))).toBeLessThanOrEqual(1);
  });
});
