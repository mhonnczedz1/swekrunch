import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const READY = '[data-nav-lab][data-ready="true"]';

async function open(page: Page, query: string): Promise<void> {
  const res = await page.goto(`/dev/nav?${query}`);
  expect(res?.status()).toBe(200);
  await page.waitForSelector(READY, { state: 'attached' });
}

test.describe('desktop nav lab', () => {
  test.beforeEach(({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) < 900, 'the Main nav is on desktop');
  });

  test('the current link looks different, and every link and the toggle are 44px tall', async ({ page }) => {
    await open(page, 'facts=full&path=/review');
    const nav = page.locator('nav[aria-label="Main demo"]');
    const current = nav.locator('a[aria-current="page"]');
    await expect(current).toHaveCount(1);
    await expect(current).toHaveText(/Review/);
    const bgOf = (l: ReturnType<typeof nav.locator>) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
    const currentBg = await bgOf(current);
    const otherBg = await bgOf(nav.locator('a:not([aria-current])').first());
    expect(currentBg).not.toBe(otherBg);
    const heights = await nav.locator('a, button').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    expect(heights.length).toBeGreaterThanOrEqual(13);
    for (const h of heights) expect(h).toBeGreaterThanOrEqual(44);
  });

  for (const scale of ['100%', '200%']) {
    test(`long values never clip a link at ${scale} text`, async ({ page }) => {
      await open(page, 'facts=long&path=/');
      await page.evaluate((s) => {
        document.documentElement.style.fontSize = s;
      }, scale);
      const nav = page.locator('nav[aria-label="Main demo"]');
      const widths = await nav.locator('a').evaluateAll((els) =>
        els.map((e) => ({ name: e.textContent, over: e.scrollWidth - e.clientWidth })),
      );
      expect(widths.length).toBe(12);
      for (const w of widths) expect(w.over, w.name ?? '').toBeLessThanOrEqual(1);
      const labels = await nav.locator('[data-label]').evaluateAll((els) =>
        els.map((e) => ({ name: e.textContent, over: e.scrollWidth - e.clientWidth })),
      );
      expect(labels.length).toBeGreaterThan(0);
      for (const l of labels) expect(l.over, l.name ?? '').toBeLessThanOrEqual(1);
      const navOver = await nav.evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(navOver).toBeLessThanOrEqual(1);
    });
  }
});

test.describe('phone tabs lab', () => {
  test.beforeEach(({ page }) => {
    test.skip((page.viewportSize()?.width ?? 0) >= 900, 'the tab bar is on phones');
  });

  test('Review names its count, and More opens with 7 links of 44px or more', async ({ page }) => {
    await open(page, 'facts=full&path=/');
    const tabs = page.locator('nav[aria-label="Tabs demo"]');
    await expect(tabs.getByRole('link', { name: /Review.*7/ })).toBeVisible();
    await tabs.locator('summary').click();
    const links = tabs.locator('details a');
    await expect(links).toHaveCount(7);
    const heights = await links.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height));
    for (const h of heights) expect(h).toBeGreaterThanOrEqual(44);
  });

  test('at 200% text on a short screen the open list stays above the bar and scrolls', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 400 });
    await open(page, 'facts=full&path=/settings');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    const tabs = page.locator('nav[aria-label="Tabs demo"]');
    await tabs.locator('summary').click();
    const list = tabs.locator('details > ul');
    await expect(list).toBeVisible();
    const box = (await list.boundingBox())!;
    const bar = (await tabs.locator('ul').first().boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y + 0.5);
    const fits = await list.evaluate((el) => el.scrollHeight > el.clientHeight);
    expect(fits).toBe(true);
  });
});
