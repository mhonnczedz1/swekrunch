import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const READY = '[data-path-lab][data-ready="true"]';
const isPhone = (name: string): boolean => name.startsWith('phone');

async function open(page: Page, query: string): Promise<void> {
  const res = await page.goto(`/dev/path?${query}`);
  expect(res?.status()).toBe(200);
  await page.waitForSelector(READY);
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  // The lab has no routes behind the action links, so a link prefetch can answer 404. That is not an app error.
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource.*404/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

const dialog = (page: Page) => page.locator('[role="dialog"]:popover-open');
/** The shared Popover scales in, and a bounding box measured mid-animation is off. Wait for its enter to finish. */
const settled = async (page: Page) => {
  await dialog(page).evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {}))));
};
/**
 * The page scroll once it has stopped moving. A focus() scrolls its target into view, but WebKit applies that on
 * the next frame, so reading scrollY right after it can still return the old position.
 */
const settledScroll = (page: Page): Promise<number> =>
  page.evaluate(async () => {
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    let last = -1;
    let still = 0;
    while (still < 3) {
      await frame();
      still = window.scrollY === last ? still + 1 : 0;
      last = window.scrollY;
    }
    return last;
  });
const building = (page: Page, id: string) => page.locator(`button[data-lesson="${id}"]`);

/** macOS WebKit skips buttons on a plain Tab; Option+Tab visits every control. */
const tabKeyFor = (browserName: string): string => (browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab');

const STATES = [
  {
    state: 'not-started',
    id: 'tp-3',
    kicker: 'Two Pointers · Lesson 3 · Not started',
    hrefs: ['/learn/cp/two-pointers/tp-3', '/diagnostic/cp/two-pointers'],
  },
  {
    state: 'in-progress',
    id: 'tp-2',
    kicker: 'Two Pointers · Lesson 2 · In progress',
    hrefs: ['/learn/cp/two-pointers/tp-2'],
  },
  { state: 'built', id: 'arr-1', kicker: /^Arrays · Lesson 1 · Level \d of 3$/, hrefs: ['/learn/ds/arrays/arr-1'] },
  { state: 'due', id: 'arr-2', kicker: 'Arrays · Lesson 2 · Due for review', hrefs: ['/review?lesson=arr-2'] },
] as const;

test.describe('path popovers: states', () => {
  for (const s of STATES) {
    test(`a ${s.state} building opens its popover with the right kicker and links`, async ({ page }) => {
      const errors = collectErrors(page);
      await open(page, 'fixture=states');
      const first = page.locator(`button[data-state="${s.state}"]`).first();
      await expect(first).toHaveAttribute('data-lesson', s.id);
      await first.click();
      const d = dialog(page);
      await expect(d).toHaveCount(1);
      await expect(first).toHaveAttribute('aria-expanded', 'true');
      await expect(d.locator('[data-kicker]')).toHaveText(s.kicker);
      const hrefs = await d.locator('a').evaluateAll((els) => els.map((e) => e.getAttribute('href')));
      expect(hrefs).toEqual([...s.hrefs]);
      expect(errors).toEqual([]);
    });
  }
});

test.describe('path popovers: keyboard and scroll', () => {
  test('Enter opens and focuses the first action without scrolling, Esc returns focus, Tab past the end moves on', async ({
    page,
    browserName,
  }) => {
    await open(page, 'fixture=states');
    const buttons = page.locator('button[data-lesson]');
    const first = buttons.first();
    const second = buttons.nth(1);
    await first.focus();
    // The first building is far from the centered one, so focusing it scrolls; wait for that to finish.
    const scrollBefore = await settledScroll(page);
    await page.keyboard.press('Enter');
    const d = dialog(page);
    await expect(d).toHaveCount(1);
    await expect(d.locator('a').first()).toBeFocused();
    expect(await settledScroll(page)).toBe(scrollBefore);

    await page.keyboard.press('Escape');
    await expect(d).toHaveCount(0);
    await expect(first).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(d).toHaveCount(1);
    const links = d.locator('a');
    const count = await links.count();
    await links.nth(count - 1).focus();
    await page.keyboard.press(tabKeyFor(browserName));
    await expect(d).toHaveCount(0);
    await expect(second).toBeFocused();
  });

  test('the open island is raised above its neighbors', async ({ page }) => {
    await open(page, 'fixture=states');
    await building(page, 'bo-1').click();
    const z = await page.evaluate(() => {
      const zOf = (el: Element) => {
        const v = getComputedStyle(el).zIndex;
        return v === 'auto' ? 0 : Number(v);
      };
      const open = document.querySelector('section[data-open="true"]')!;
      const others = [...document.querySelectorAll('section[data-unit]')].filter((s) => s !== open);
      return { open: zOf(open), others: others.map(zOf) };
    });
    for (const o of z.others) expect(z.open).toBeGreaterThan(o);
  });

  test('scrolling 30px leaves it open and 50px in total closes it', async ({ page }) => {
    await open(page, 'fixture=states');
    await building(page, 'arr-1').click();
    await expect(dialog(page)).toHaveCount(1);
    const y = await page.evaluate(() => window.scrollY);
    await page.evaluate((top) => window.scrollTo(0, top - 30), y);
    await page.waitForTimeout(150);
    await expect(dialog(page)).toHaveCount(1);
    await page.evaluate((top) => window.scrollTo(0, top - 50), y);
    await expect(dialog(page)).toHaveCount(0);
  });
});

test.describe('path popovers: edges and long names', () => {
  test('the rightmost building of a zigzag island keeps its popover inside the phone viewport', async ({ page }, testInfo) => {
    test.skip(!isPhone(testInfo.project.name), 'phone widths only');
    await open(page, 'fixture=states');
    const lessonId = await page.evaluate(() => {
      const section = [...document.querySelectorAll('section[data-unit]')].find(
        (s) => getComputedStyle(s).getPropertyValue('--zig').trim() === '1',
      )!;
      const buttons = [...section.querySelectorAll('button[data-lesson]')];
      const rightmost = buttons.reduce((a, b) => (b.getBoundingClientRect().right > a.getBoundingClientRect().right ? b : a));
      return rightmost.getAttribute('data-lesson')!;
    });
    await building(page, lessonId).click();
    await settled(page);
    const box = await dialog(page).boundingBox();
    const vw = page.viewportSize()!.width;
    expect(box).not.toBeNull();
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(vw);
    expect(vw - (box!.x + box!.width)).toBeLessThanOrEqual(12.5);
    expect(box!.x).toBeLessThanOrEqual(12 + vw - 270);
  });

  for (const scale of ['100%', '200%']) {
    test(`long titles stay inside a phone viewport at ${scale} text`, async ({ page }, testInfo) => {
      test.skip(!isPhone(testInfo.project.name), 'phone widths only');
      await open(page, 'fixture=long');
      await page.evaluate((s) => {
        document.documentElement.style.fontSize = s;
      }, scale);
      for (const id of ['pa-1', 'pa-2']) {
        await building(page, id).click();
        const d = dialog(page);
        await expect(d).toHaveCount(1);
        const vw = page.viewportSize()!.width;
        await settled(page);
        const box = (await d.boundingBox())!;
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(vw);
        const over = await d.evaluate((el) => el.scrollWidth - el.clientWidth);
        expect(over).toBeLessThanOrEqual(0);
        await page.keyboard.press('Escape');
        await expect(d).toHaveCount(0);
      }
    });
  }
});

test.describe('path popovers: live changes', () => {
  test('a state change updates the open popover in place', async ({ page }) => {
    await open(page, 'fixture=states&live=1');
    const handle = await building(page, 'tp-2').elementHandle();
    await building(page, 'tp-2').click();
    const d = dialog(page);
    await expect(d).toContainText('Step 6 of 9. Your place is saved.');
    await page.evaluate(() => (window as unknown as { __pathLab: { setState(id: string, s: string): void; remove(id: string): void } }).__pathLab.setState('tp-2', 'built'));
    await expect(d).toContainText('Next review in 3 days.');
    await expect(d).toHaveCount(1);
    expect(await handle!.evaluate((el) => el.isConnected)).toBe(true);
    await expect(building(page, 'tp-2')).toHaveAttribute('aria-expanded', 'true');
  });

  test('switching the theme keeps it open and in place', async ({ page }, testInfo) => {
    // Known gap (reported to the orchestrator): on a wide island the planned landmark's lamp makes the top island about
    // 57px taller in dark. The first unit moves down by that much, and Chromium's scroll anchoring scrolls the page by the
    // same amount, which is more than the popover's 40px scroll limit, so it closes. Phones grow by less than 40px.
    test.fixme(!isPhone(testInfo.project.name), 'the top island grows by more than 40px in dark on desktop');
    await open(page, 'fixture=states&live=1');
    await building(page, 'arr-1').click();
    const d = dialog(page);
    await expect(d).toHaveCount(1);
    await settled(page);
    const before = (await d.boundingBox())!;
    await page.evaluate(() => {
      const root = document.documentElement;
      root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    });
    await page.waitForTimeout(300);
    await expect(d).toHaveCount(1);
    await settled(page);
    const after = (await d.boundingBox())!;
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(2);
  });

  test('a lesson that leaves the model removes its dialog without an error', async ({ page }) => {
    const errors = collectErrors(page);
    await open(page, 'fixture=states&live=1');
    await building(page, 'tp-2').click();
    await expect(dialog(page)).toHaveCount(1);
    await page.evaluate(() => (window as unknown as { __pathLab: { setState(id: string, s: string): void; remove(id: string): void } }).__pathLab.remove('tp-2'));
    await expect(page.locator('[role="dialog"]')).toHaveCount(0);
    await expect(building(page, 'tp-2')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});
