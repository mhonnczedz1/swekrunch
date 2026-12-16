import { expect, test, type Page } from '@playwright/test';
import { motion } from '../../src/ui/motion/tokens';

const DURATIONS: number[] = Object.values(motion.duration);

interface Seen {
  props: string[];
  duration: number;
  delay: number;
  part: string | null;
  target: string;
  origin: string;
  scene: boolean;
}

const lab = (page: Page) => page.locator('[data-lesson-lab]');
const main = (page: Page) => page.locator('[data-lesson-lab] main');
const footerButton = (page: Page, name: string) => page.locator('footer').getByRole('button', { name, exact: true });

/** Records every Animation that ever shows up, with its target, timing and keyframe properties. */
async function watch(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __seen: Seen[]; __tracked: Set<Animation> };
    w.__seen = [];
    w.__tracked = new Set();
    const note = (a: Animation) => {
      if (w.__tracked.has(a)) return;
      w.__tracked.add(a);
      const eff = a.effect as KeyframeEffect | null;
      if (!eff?.getKeyframes) return;
      const props = [
        ...new Set(
          eff
            .getKeyframes()
            .flatMap((k) => Object.keys(k))
            .filter((p) => !['offset', 'computedOffset', 'easing', 'composite'].includes(p)),
        ),
      ];
      const t = eff.target as HTMLElement | null;
      const tg = t?.closest('[data-finish-part]') as HTMLElement | null;
      w.__seen.push({
        props,
        duration: Number(eff.getTiming().duration),
        delay: Number(eff.getTiming().delay ?? 0),
        part: tg?.dataset.finishPart ?? null,
        target: t ? `${t.tagName.toLowerCase()}${t.dataset.step !== undefined ? '[step]' : ''}` : '',
        origin: t ? getComputedStyle(t).transformOrigin : '',
        scene: !!t?.closest('svg[role="img"]') && t.getAttribute('data-id') !== null,
      });
    };
    const orig = Element.prototype.animate;
    Element.prototype.animate = function (kf: Keyframe[], o?: KeyframeAnimationOptions) {
      const a = orig.call(this, kf, o);
      note(a);
      return a;
    };
    const loop = () => {
      document.getAnimations().forEach(note);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  });
}
const seen = (page: Page) => page.evaluate(() => (window as unknown as { __seen: Seen[] }).__seen);
const mark = (page: Page) => page.evaluate(() => (window as unknown as { __seen: Seen[] }).__seen.length);

async function open(page: Page) {
  await page.goto('/dev/lesson?reset=1');
  await expect(lab(page)).toHaveAttribute('data-hydrated', 'true');
  await expect(main(page).locator('h1')).toBeVisible();
}

async function toFinish(page: Page) {
  const cont = (name: string) => footerButton(page, name);
  const settle = async () => {
    await cont('Check').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('dialog')).toBeHidden();
  };
  await cont('Continue').click(); // hook
  await cont('Continue').click(); // explain
  await main(page).getByRole('button', { name: 'Next frame' }).click();
  await main(page).getByRole('button', { name: 'Next frame' }).click();
  await cont('Continue').click(); // see
  await main(page).getByRole('button', { name: 'Go to the peg with the name' }).click();
  await settle();
  await main(page).getByRole('button', { name: 'False', exact: true }).click();
  await settle();
  const group = main(page).getByRole('group', { name: 'Match each word to its meaning.' });
  for (const [l, r] of [['Peg', 'One slot'], ['Name', 'What you look up'], ['Coat', 'What you store']] as const) {
    await group.locator('ul').first().getByRole('button', { name: l, exact: true }).click();
    await group.locator('ul').nth(1).getByRole('button', { name: r, exact: true }).click();
  }
  await settle();
  for (const id of ['a', 'b', 'c', 'd', 'e', 'g', 'f']) await main(page).locator(`[data-block-id="${id}"]`).click();
  await settle();
  await cont('Continue').click(); // example
  await main(page).getByRole('button', { name: 'Reveal a strong answer' }).click();
  await main(page).getByRole('button', { name: 'Nailed it' }).click();
  await cont('Continue').click(); // probe
  await cont('Continue').click(); // rule
  await cont('Finish lesson').click(); // workshop
  await expect(page.getByRole('link', { name: 'Back to path' })).toBeVisible();
}

const onlyTokens = (all: Seen[]) => {
  for (const s of all) {
    expect(s.props.every((p) => p === 'transform' || p === 'opacity'), JSON.stringify(s)).toBe(true);
    expect(DURATIONS, JSON.stringify(s)).toContain(s.duration);
  }
};

test.describe('lesson motion', () => {
  test.beforeEach(async ({ page }) => {
    await watch(page);
    await open(page);
  });

  test('a step change fades the new content in (opacity only, quick)', async ({ page }) => {
    const before = await mark(page);
    await footerButton(page, 'Continue').click();
    await expect(main(page).locator('h1')).toHaveText('Why the name helps');
    await expect.poll(async () => (await seen(page)).slice(before).some((s) => s.target === 'div[step]')).toBe(true);
    const fade = (await seen(page)).slice(before).find((s) => s.target === 'div[step]')!;
    expect(fade.props).toEqual(['opacity']);
    expect(fade.duration).toBe(motion.duration.quick);
  });

  test('a miss pops the new Again segment in from its left edge', async ({ page }) => {
    await footerButton(page, 'Continue').click();
    await footerButton(page, 'Continue').click();
    await main(page).getByRole('button', { name: 'Next frame' }).click();
    await main(page).getByRole('button', { name: 'Next frame' }).click();
    await footerButton(page, 'Continue').click();
    await expect(main(page).locator('h1')).toHaveText('Which step finds a coat fastest?');
    const before = await mark(page);
    await main(page).getByRole('button', { name: 'Walk the whole row' }).click();
    await footerButton(page, 'Check').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Continue' }).click();
    const segs = page.getByRole('list', { name: 'Lesson progress' }).getByRole('button', { name: /, Again,/ });
    await expect(segs).toHaveCount(1);
    const pop = (await seen(page)).slice(before).filter((s) => s.target === 'li');
    expect(pop.length).toBeGreaterThan(0);
    expect(pop[0]!.props.sort()).toEqual(['opacity', 'transform']);
    expect(pop[0]!.duration).toBe(motion.duration.base);
    expect(pop[0]!.origin.startsWith('0px')).toBe(true);
  });

  test('the finish screen plays kicker, heading, then text, on tokens only', async ({ page }) => {
    await toFinish(page);
    await page.waitForTimeout(1200);
    const parts = (await seen(page)).filter((s) => s.part !== null);
    const by = (p: string) => parts.find((s) => s.part === p)!;
    expect(by('kicker')).toBeTruthy();
    expect(by('heading').delay).toBeGreaterThan(by('kicker').delay);
    expect(by('text').delay).toBeGreaterThan(by('heading').delay);
    // Each starts as the one before settles: no long pause.
    expect(by('text').delay - by('heading').delay).toBeLessThanOrEqual(motion.duration.base);
    for (const p of ['kicker', 'heading', 'text']) expect(by(p).props.sort()).toEqual(['opacity', 'transform']);
    onlyTokens(await seen(page));
  });

  test('the building rises before the heading, then Swek lands, on tokens only', async ({ page }) => {
    await toFinish(page);
    await expect(page.getByRole('img', { name: 'Fixture unit island with the new building' })).toBeVisible();
    await expect(page.locator('svg[role="img"] [data-actor="swek"]')).toHaveCount(1, { timeout: 5000 });
    await page.waitForTimeout(1200);
    const all = await seen(page);
    const rise = all.filter((s) => s.scene);
    const heading = all.find((s) => s.part === 'heading')!;
    expect(rise.length).toBeGreaterThan(0);
    expect(Math.min(...rise.map((s) => s.delay))).toBeLessThan(heading.delay);
    for (const s of rise) expect(s.props.sort()).toEqual(['opacity', 'transform']);
    onlyTokens(all);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('every animation, through to the finish screen, is opacity only', async ({ page }) => {
      await toFinish(page);
      await page.waitForTimeout(1200);
      const all = await seen(page);
      expect(all.some((s) => s.part === 'text')).toBe(true);
      for (const s of all) expect(s.props, JSON.stringify(s)).toEqual(['opacity']);
      onlyTokens(all);
      expect(all.some((s) => s.scene)).toBe(true);
    });

    test('Swek is placed without a hop: its position never changes after it appears', async ({ page }) => {
      await toFinish(page);
      const swek = page.locator('svg[role="img"] [data-actor="swek"]');
      await expect(swek).toHaveCount(1, { timeout: 5000 });
      const transforms = await page.evaluate(
        () =>
          new Promise<string[]>((resolve) => {
            const out: string[] = [];
            const t0 = performance.now();
            const tick = () => {
              out.push(document.querySelector('svg[role="img"] [data-actor="swek"]')?.getAttribute('transform') ?? '');
              if (performance.now() - t0 < 700) requestAnimationFrame(tick);
              else resolve(out);
            };
            requestAnimationFrame(tick);
          }),
      );
      expect(new Set(transforms).size).toBe(1);
    });
  });
});
