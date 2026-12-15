import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { fmt, project } from '../../src/engine/core/project.ts';
import { SPECIAL_KEYS, STYLE_KEYS } from '../../src/engine/core/types.ts';

const READY = '[data-engine-lab][data-ready="true"]';
const isDark = (name: string): boolean => name.endsWith('-dark');

async function open(page: Page, query: string): Promise<void> {
  const res = await page.goto(`/dev/engine?${query}`);
  expect(res?.status()).toBe(200);
  await page.waitForSelector(READY);
}

test.describe('engine lab: gallery view', () => {
  test('every style and special key renders, fallbacks are marked', async ({ page }, testInfo) => {
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    page.on('pageerror', (e) => errors.push(e.message));
    await open(page, 'view=gallery');
    for (const k of STYLE_KEYS) await expect(page.locator(`[data-style-key="${k}"] g[data-k]`).first()).toBeAttached();
    for (const k of SPECIAL_KEYS) await expect(page.locator(`[data-special-key="${k}"] g[data-k]`).first()).toBeAttached();
    const dark = isDark(testInfo.project.name);
    await expect(page.locator('[data-fallback="true"]')).toHaveCount(dark ? 1 : 3);
    await expect(page.locator('[data-fallback="true"]').first()).toContainText('fallback');
    if (dark) await expect(page.locator('svg.sky').first()).toBeAttached();
    expect(errors).toEqual([]);
  });
});

interface ScrollResult {
  counts: number[];
  centerRendered: boolean[];
  longFrames: number[];
  bound: number;
}

/** Scrolls the 30-island path from the bottom to the top at 40px per frame, sampling every frame. */
async function scrollPath(page: Page, scroller: boolean, throttle: boolean): Promise<ScrollResult> {
  await open(page, `view=path&islands=30${scroller ? '&scroller=1' : ''}`);
  const mount = await page.locator(READY).getAttribute('data-mount-ms');
  test.info().annotations.push({ type: `mount-ms (scroller=${scroller})`, description: String(mount) });
  const client = throttle ? await page.context().newCDPSession(page) : null;
  await client?.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  try {
    return await page.evaluate(async (useScroller) => {
      const frame = (): Promise<void> => new Promise((r) => requestAnimationFrame(() => r()));
      const scrollEl = useScroller ? document.querySelector<HTMLElement>('[data-scroller]')! : document.scrollingElement!;
      const islands = Array.from(document.querySelectorAll<HTMLElement>('[data-island]'));
      const h = islands[0]!.getBoundingClientRect().height;
      const H = useScroller ? scrollEl.clientHeight : window.innerHeight;
      const bound = Math.ceil((3 * H) / h) + 2;
      const max = scrollEl.scrollHeight - H;
      // Warm-up pass (not measured): the first scroll of a fresh page pays one-time raster costs.
      for (let top = 0; top <= max; top += 200) {
        scrollEl.scrollTop = top;
        await frame();
      }
      scrollEl.scrollTop = max;
      await frame();
      await frame();
      await frame();
      // Measure only the scroll itself: the first mount and the jump to the bottom stay out of the window.
      const loaf: number[] = [];
      try {
        new PerformanceObserver((list) => {
          for (const e of list.getEntries()) loaf.push(e.duration);
        }).observe({ type: 'long-animation-frame' });
      } catch {
        // Without long-animation-frame support there is nothing to measure.
      }
      const counts: number[] = [];
      const centerRendered: boolean[] = [];
      for (let top = max; top >= 0; top -= 40) {
        scrollEl.scrollTop = top;
        await frame();
        counts.push(document.querySelectorAll('svg[data-rendered="true"]').length);
        if (useScroller) {
          const box = scrollEl.getBoundingClientRect();
          const cy = box.top + box.height / 2;
          const hit = islands.find((el) => {
            const r = el.getBoundingClientRect();
            return r.top <= cy && cy < r.bottom;
          });
          centerRendered.push(hit?.querySelector('svg')?.getAttribute('data-rendered') === 'true');
        }
      }
      await frame();
      return { counts, centerRendered, longFrames: loaf, bound };
    }, scroller);
  } finally {
    await client?.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  }
}

test.describe('30 islands @perf', () => {
  test.describe.configure({ mode: 'serial' });
  test.beforeEach(({ browserName }, testInfo) => {
    test.skip(browserName !== 'chromium' || !testInfo.project.name.startsWith('phone'), 'chromium phone projects only');
  });

  for (const scroller of [false, true]) {
    const where = scroller ? 'in a scroller' : 'on the page';
    test(`culls to the visible area and stays under 250ms per frame, ${where}`, async ({ page }) => {
      const r = await scrollPath(page, scroller, false);
      expect(r.counts.length).toBeGreaterThan(10);
      for (const n of r.counts) {
        expect(n).toBeGreaterThanOrEqual(1);
        expect(n).toBeLessThanOrEqual(r.bound);
      }
      if (scroller) expect(r.centerRendered.every(Boolean)).toBe(true);
      // Wall-clock frame times swing with host load (other sessions share this machine), so the long-frame
      // bound is enforced on CI and with SWK_PERF=1. The culling counts above are deterministic and always run.
      if (process.env.CI || process.env.SWK_PERF === '1') {
        for (const d of r.longFrames) expect(d).toBeLessThanOrEqual(250);
      }
    });

    test(`no long frame under 4x CPU throttle, ${where}`, async ({ page }) => {
      test.skip(process.env.SWK_PERF !== '1', 'local and MVP check: set SWK_PERF=1');
      const r = await scrollPath(page, scroller, true);
      for (const n of r.counts) expect(n).toBeLessThanOrEqual(r.bound);
      expect(r.longFrames).toEqual([]);
    });
  }
});

test('a culled Swek comes back where it was', async ({ page }) => {
  await open(page, 'view=path&islands=30');
  const actor = page.locator('g[data-actor="swek"]');
  await page.locator('[data-island="15"]').scrollIntoViewIfNeeded();
  await expect(actor).toBeAttached();
  const before = await actor.getAttribute('transform');
  expect(before).toMatch(/^translate\(/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(actor).toHaveCount(0);
  await page.locator('[data-island="15"]').scrollIntoViewIfNeeded();
  await expect(actor).toBeAttached();
  expect(await actor.getAttribute('transform')).toBe(before);
});

test.describe('hop', () => {
  const [tx, ty] = project(2, 1, 2, 30);
  const target = `translate(${fmt(tx)},${fmt(ty)})`;
  const record = (page: Page): Promise<void> =>
    page.evaluate(() => {
      const w = window as unknown as { __t: (string | null)[] };
      w.__t = [];
      const g = document.querySelector('g[data-actor="swek"]')!;
      new MutationObserver(() => w.__t.push(g.getAttribute('transform'))).observe(g, { attributes: true, attributeFilter: ['transform'] });
    });
  const values = (page: Page): Promise<(string | null)[]> => page.evaluate(() => (window as unknown as { __t: (string | null)[] }).__t);

  test('moves through several frames and ends on the target', async ({ page }) => {
    await open(page, 'view=hop');
    await record(page);
    await page.getByRole('button', { name: 'Hop' }).click();
    await expect.poll(async () => (await values(page)).at(-1)).toBe(target);
    expect(new Set(await values(page)).size).toBeGreaterThan(3);
  });

  test('with reduced motion it jumps once', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page, 'view=hop');
    await record(page);
    await page.getByRole('button', { name: 'Hop' }).click();
    await expect.poll(async () => (await values(page)).length).toBe(1);
    await page.waitForTimeout(700);
    expect(await values(page)).toEqual([target]);
  });
});

test.describe('rise', () => {
  interface Seen { id: string; animations: number; keys: string[]; opacity: string }
  const META = new Set(['offset', 'computedOffset', 'easing', 'composite']);

  async function load(page: Page, reduced: boolean): Promise<{ seen: Seen[]; ids: string[] }> {
    await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
    await page.addInitScript(() => {
      const w = window as unknown as { __seen: unknown[] };
      w.__seen = [];
      // Records each item when its insertion is delivered (after the synchronous commit and its layout effects),
      // then holds its animations at time 0 so the starting opacity can be read.
      new MutationObserver((records) => {
        for (const rec of records) {
          for (const node of Array.from(rec.addedNodes)) {
            if (!(node instanceof Element) || !node.matches('g[data-id]')) continue;
            const anims = node.getAnimations();
            const keys = new Set<string>();
            for (const a of anims) for (const kf of (a.effect as KeyframeEffect).getKeyframes()) for (const k of Object.keys(kf)) keys.add(k);
            for (const a of anims) {
              a.pause();
              a.currentTime = 0;
            }
            w.__seen.push({ id: node.getAttribute('data-id'), animations: anims.length, keys: [...keys], opacity: getComputedStyle(node).opacity });
          }
        }
      }).observe(document, { childList: true, subtree: true });
    });
    await open(page, 'view=rise');
    const ids = ((await page.locator('[data-rise-ids]').getAttribute('data-rise-ids')) ?? '').split(',');
    const seen = await page.evaluate(() => (window as unknown as { __seen: Seen[] }).__seen);
    return { seen: seen.filter((s) => ids.includes(s.id)), ids };
  }

  test('items are hidden before their first paint and animate only transform and opacity', async ({ page }) => {
    const { seen, ids } = await load(page, false);
    expect(seen.map((s) => s.id).sort()).toEqual([...ids].sort());
    for (const s of seen) {
      expect(s.animations).toBe(1);
      expect(s.opacity).toBe('0');
      expect(s.keys.filter((k) => !META.has(k)).sort()).toEqual(['opacity', 'transform']);
    }
  });

  test('with reduced motion only opacity animates', async ({ page }) => {
    const { seen } = await load(page, true);
    expect(seen).toHaveLength(3);
    for (const s of seen) expect(s.keys.filter((k) => !META.has(k))).toEqual(['opacity']);
  });
});
