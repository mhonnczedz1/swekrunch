import { expect, test, type Page } from '@playwright/test';

const lab = (page: Page) => page.locator('[data-cheat-lab]');
const items = (page: Page) => lab(page).locator('li');
const search = (page: Page) => page.getByRole('searchbox', { name: 'Search your rules' });

async function open(page: Page) {
  const res = await page.goto('/dev/cheat-sheet');
  expect(res?.status()).toBe(200);
  await expect(lab(page)).toHaveAttribute('data-hydrated', 'true');
  await expect(items(page)).toHaveCount(40);
}

test('search answers each keystroke in under 100ms', async ({ page }) => {
  await open(page);
  await page.evaluate(() => {
    const w = window as unknown as { __gaps: number[] };
    w.__gaps = [];
    let inputAt = 0;
    document.addEventListener('input', () => (inputAt = performance.now()), true);
    new MutationObserver(() => {
      if (inputAt) {
        w.__gaps.push(performance.now() - inputAt);
        inputAt = 0;
      }
    }).observe(document.querySelector('[data-cheat-lab]')!, { subtree: true, childList: true, attributes: true, characterData: true });
  });
  await search(page).click();
  await search(page).pressSequentially('grow', { delay: 40 });
  await expect(page.locator('[aria-live="polite"]')).toHaveText(/rules? match/);
  const gaps = await page.evaluate(() => (window as unknown as { __gaps: number[] }).__gaps);
  expect(gaps.length).toBeGreaterThanOrEqual(4);
  for (const gap of gaps) expect(gap).toBeLessThan(100);
  const shown = await items(page).evaluateAll((els) => els.filter((e) => getComputedStyle(e).display !== 'none').length);
  expect(shown).toBeGreaterThan(0);
  expect(shown).toBeLessThan(40);
});

test('print shows all 40 rules in one column and hides the navs, search, and buttons', async ({ page }) => {
  await open(page);
  await search(page).fill('grow');
  await expect(page.locator('mark').first()).toBeVisible();
  await page.emulateMedia({ media: 'print' });
  const lefts = await items(page).evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { left: Math.round(r.left), shown: getComputedStyle(e).display !== 'none' && r.height > 0 };
    }),
  );
  expect(lefts).toHaveLength(40);
  expect(lefts.every((l) => l.shown)).toBe(true);
  expect(new Set(lefts.map((l) => l.left)).size).toBe(1);
  // The lab's stand-in navs and the app shell's own (if any) must all be hidden.
  await expect(page.locator('nav[aria-label="Main"], nav[aria-label="Tabs"]').filter({ visible: true })).toHaveCount(0);
  await expect(search(page)).toBeHidden();
  await expect(page.locator('[data-cheat-lab] button')).toHaveCount(0);
  const colors = await page.evaluate(() => {
    const cs = getComputedStyle(document.querySelector('[data-cheat-lab] h1')!);
    return { color: cs.color, bg: getComputedStyle(document.body).backgroundColor };
  });
  expect(colors.color).not.toBe(colors.bg);
});

test('at 200% text on a phone, nothing scrolls sideways', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 780 });
  await open(page);
  await page.addStyleTag({ content: 'html { font-size: 200% !important; }' });
  await expect(items(page).first()).toBeVisible();
  const { scrollW, clientW } = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    clientW: document.documentElement.clientWidth,
  }));
  expect(scrollW).toBeLessThanOrEqual(clientW);
});
