import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const READY = '[data-path-lab][data-ready="true"]';
const isDark = (name: string): boolean => name.endsWith('-dark');
const isPhone = (name: string): boolean => name.startsWith('phone');

async function open(page: Page, fixture: string): Promise<void> {
  const res = await page.goto(`/dev/path?fixture=${fixture}`);
  expect(res?.status()).toBe(200);
  await page.waitForSelector(READY);
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  // The lab has no routes behind the Resume bar link, so its prefetch can answer 404. That is not an app error.
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource.*404/.test(m.text()) && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

test.describe('path lab: states', () => {
  test('every building state renders, with no errors, and the sky only in dark', async ({ page }, testInfo) => {
    const errors = collectErrors(page);
    await open(page, 'states');
    for (const state of ['not-started', 'in-progress', 'built', 'due']) {
      await expect(page.locator(`button[data-state="${state}"]`).first()).toBeAttached();
    }
    if (isDark(testInfo.project.name)) await expect(page.locator('svg.sky').first()).toBeAttached();
    else await expect(page.locator('svg.sky')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('sections are 236px wide on phones and 300px on desktop, zigzagging', async ({ page }) => {
    await open(page, 'states');
    const wide = (page.viewportSize()?.width ?? 0) >= 900;
    const widths = await page.locator('section[data-unit]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
    expect(widths).toHaveLength(7);
    for (const w of widths) expect(w).toBe(wide ? 300 : 236);
    const shifts = await page.locator('section[data-unit]').evaluateAll((els) =>
      els.slice(0, 4).map((e) => {
        const t = getComputedStyle(e).transform;
        return t === 'none' ? 0 : new DOMMatrix(t).m41;
      }),
    );
    expect(shifts).toEqual(wide ? [0, 80, 0, -80] : [0, 54, 0, -54]);
  });

  test('on open the here section is centered in the viewport', async ({ page }) => {
    await open(page, 'states');
    await expect
      .poll(async () =>
        page.locator('section[data-here="true"]').evaluate((el) => {
          const r = el.getBoundingClientRect();
          return Math.abs(r.top + r.height / 2 - window.innerHeight / 2);
        }),
      )
      .toBeLessThanOrEqual(40);
  });

  test('buttons are at least 24 wide and 44 tall, report their lesson, and Tab reaches them in order', async ({ page, browserName }) => {
    await open(page, 'states');
    const buttons = page.locator('button[data-lesson]');
    const ids = await buttons.evaluateAll((els) => els.map((e) => e.getAttribute('data-lesson')));
    expect(ids.length).toBeGreaterThan(10);
    for (const id of ids) {
      const box = await page.locator(`button[data-lesson="${id}"]`).boundingBox();
      expect(box, id!).not.toBeNull();
      // Islands Decisions: pitch-wide (27 to 35px) and 58px tall, above the WCAG 2.2 minimum target of 24px.
      expect(box!.width, `${id} width`).toBeGreaterThanOrEqual(24);
      expect(box!.height, `${id} height`).toBeGreaterThanOrEqual(44);
    }
    await page.evaluate(() => {
      window.scrollTo(0, 0);
      (document.activeElement as HTMLElement | null)?.blur();
    });
    // macOS WebKit skips buttons on a plain Tab (Safari's default); Option+Tab visits every control.
    const tabKey = browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
    const reached: string[] = [];
    for (let i = 0; i < 200 && reached.length < ids.length; i++) {
      await page.keyboard.press(tabKey);
      const id = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-lesson') ?? null);
      if (id) reached.push(id);
    }
    expect(reached).toEqual(ids);

    // Last, because a click opens the building's popover and moves the focus start point.
    await page.locator(`button[data-lesson="${ids[3]}"]`).dispatchEvent('click');
    await expect(page.locator('[data-path-lab]')).toHaveAttribute('data-selected', ids[3]!);
  });
});

interface ScrollRun {
  counts: number[];
  longFrames: number[];
}

/** Scrolls from the top to the bottom at 40px per frame, sampling the rendered scenes each frame. */
async function scrollThrough(page: Page): Promise<ScrollRun> {
  return page.evaluate(async () => {
    const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
    const el = document.scrollingElement!;
    const max = el.scrollHeight - window.innerHeight;
    // Warm-up pass (not measured): the first scroll of a fresh page pays one-time raster costs.
    for (let top = 0; top <= max; top += 200) {
      el.scrollTop = top;
      await frame();
    }
    el.scrollTop = 0;
    await frame();
    await frame();
    await frame();
    // Measure only the scroll itself: the warm-up and the jump back to the top stay out of the window.
    const longFrames: number[] = [];
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) longFrames.push(e.duration);
      }).observe({ type: 'long-animation-frame' });
    } catch {
      // Without long-animation-frame support there is nothing to measure.
    }
    const counts: number[] = [];
    for (let top = 0; top <= max; top += 40) {
      el.scrollTop = top;
      await frame();
      counts.push(document.querySelectorAll('svg[data-rendered="true"]').length);
    }
    await frame();
    await frame();
    return { counts, longFrames };
  });
}

test.describe('thirty islands', () => {
  test.setTimeout(120_000);
  test('at most 14 scenes are rendered at any point while scrolling', async ({ page }) => {
    await open(page, 'thirty');
    const r = await scrollThrough(page);
    expect(r.counts.length).toBeGreaterThan(50);
    for (const n of r.counts) expect(n).toBeLessThanOrEqual(14);
    expect(Math.max(...r.counts)).toBeGreaterThanOrEqual(1);
  });

  test('no long animation frame under 4x CPU throttle', async ({ page, browserName }, testInfo) => {
    test.skip(browserName !== 'chromium' || !isPhone(testInfo.project.name), 'chromium phone projects only');
    test.skip(process.env.SWK_PERF !== '1', 'local and MVP check: set SWK_PERF=1');
    await open(page, 'thirty');
    const client = await page.context().newCDPSession(page);
    await client.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    try {
      const r = await scrollThrough(page);
      expect(r.counts.length).toBeGreaterThan(50);
      expect(r.longFrames).toEqual([]);
    } finally {
      await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
    }
  });
});

test.describe('long names', () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(!isPhone(testInfo.project.name), 'phone projects only');
  });

  async function check(page: Page): Promise<void> {
    const sideways = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, view: window.innerWidth }));
    expect(sideways.scroll).toBe(sideways.view);
    const clipped = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('[role="group"], [role="group"] > *, section[data-unit] > p, section[data-unit] > p small')]
        .filter((e) => e.scrollWidth > e.clientWidth)
        .map((e) => `${e.tagName} ${e.textContent}`),
    );
    expect(clipped).toEqual([]);
  }

  test('nothing is clipped and the page does not scroll sideways', async ({ page }) => {
    await open(page, 'long');
    await check(page);
  });

  test('the same at a 200% root font size', async ({ page }) => {
    await open(page, 'long');
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    await check(page);
  });
});

test('an empty path renders no sections and logs nothing', async ({ page }) => {
  const errors = collectErrors(page);
  await open(page, 'empty');
  await expect(page.locator('section[data-unit]')).toHaveCount(0);
  await expect(page.locator('[role="group"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});
