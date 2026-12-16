import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const READY = '[data-path-lab][data-ready="true"]';

async function open(page: Page, query: string): Promise<void> {
  const res = await page.goto(`/dev/path?${query}`);
  expect(res?.status()).toBe(200);
  await page.waitForSelector(READY);
}

const resume = (page: Page) => page.locator('a[aria-label^="Resume"], a[aria-label^="Start"]').filter({ has: page.locator('[data-resume-title]') });
const tabs = (page: Page) => page.locator('nav[aria-label="Tabs"]');

test.describe('phone header and Resume bar', () => {
  test.beforeEach(({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= 900, 'phone projects only');
  });

  test('the header toggles the theme', async ({ page }) => {
    await open(page, 'fixture=states');
    const before = await page.evaluate(() => document.documentElement.dataset.theme);
    const toggle = page.locator('header').getByRole('button');
    await expect(toggle).toBeVisible();
    await toggle.click();
    const after = await page.evaluate(() => document.documentElement.dataset.theme);
    expect(after).not.toBe(before);
    expect(['light', 'dark']).toContain(after);
  });

  test('the streak shows with full facts and is absent with the MVP facts', async ({ page }) => {
    await open(page, 'fixture=states&facts=full');
    await expect(page.locator('[data-streak]')).toHaveText('Streak: 12 days');
    await open(page, 'fixture=states&facts=mvp');
    await expect(page.locator('[data-streak]')).toHaveCount(0);
  });

  test('the Resume bar links to the in-progress lesson', async ({ page }) => {
    await open(page, 'fixture=states&facts=mvp');
    const bar = resume(page);
    await expect(bar).toHaveCount(1);
    await expect(bar).toHaveAttribute('aria-label', /^Resume .*, step 6 of 9$/);
    await expect(bar).toHaveAttribute('href', /tp-2$/);
    await expect(bar).toHaveCSS('-webkit-tap-highlight-color', 'rgba(0, 0, 0, 0)');
  });

  test('there is no Resume bar when every lesson is built', async ({ page }) => {
    await open(page, 'fixture=built&facts=mvp');
    await expect(resume(page)).toHaveCount(0);
  });

  test('the bar sits above the tab bar, and the first unit label stays above the bar at the page end', async ({ page }) => {
    await open(page, 'fixture=states&facts=mvp');
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    const bar = (await resume(page).boundingBox())!;
    const tab = (await tabs(page).boundingBox())!;
    expect(bar.y + bar.height).toBeLessThanOrEqual(tab.y);
    const label = (await page.locator('section[data-unit]').first().locator('p').last().boundingBox())!;
    expect(label.y + label.height).toBeLessThanOrEqual(bar.y);
  });

  test('with More open, the list is on top of the Resume bar', async ({ page }) => {
    await open(page, 'fixture=states&facts=mvp');
    await tabs(page).locator('summary').click();
    const list = tabs(page).locator('details > ul');
    await expect(list).toBeVisible();
    const inside = await list.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return el.contains(hit);
    });
    expect(inside).toBe(true);
  });

  test('a long title is cut, the bar fits the screen, and nothing scrolls sideways at 200% text', async ({ page }) => {
    await open(page, 'fixture=long&facts=mvp');
    const cut = await page.locator('[data-resume-title]').evaluate((el) => el.scrollWidth > el.clientWidth);
    expect(cut).toBe(true);
    const width = await resume(page).evaluate((el) => el.getBoundingClientRect().width);
    expect(width).toBeLessThanOrEqual(page.viewportSize()!.width - 24);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(over).toBeLessThanOrEqual(0);
    const wide = await resume(page).evaluate((el) => el.getBoundingClientRect().width);
    expect(wide).toBeLessThanOrEqual(page.viewportSize()!.width - 24);
  });
});

test.describe('desktop', () => {
  test.beforeEach(({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) < 900, 'desktop projects only');
  });

  test('no Resume bar, and the page has one h1', async ({ page }) => {
    await open(page, 'fixture=states&facts=full');
    await expect(resume(page)).toBeHidden();
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toHaveText('SWEKrunch');
    await expect(page.locator('[data-streak]')).toBeHidden();
  });
});
