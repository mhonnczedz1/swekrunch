import { expect, test, type Page } from '@playwright/test';
import { motion } from '../../src/ui/motion/tokens';

const ANSWER = ['a', 'b', 'c', 'd', 'e', 'g', 'f'];
const DURATIONS: number[] = Object.values(motion.duration);

interface Seen {
  props: string[];
  duration: number;
}

const lab = (page: Page) => page.locator('[data-puzzle-lab]');
const block = (page: Page, id: string) => lab(page).locator(`[data-block-id="${id}"]`);

/** Records every Element.animate call and every Animation that ever shows up in document.getAnimations(). */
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
      w.__seen.push({ props, duration: Number(eff.getTiming().duration) });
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

async function drag(page: Page, id: string) {
  const b = (await block(page, id).boundingBox())!;
  const list = (await lab(page).getByRole('list', { name: 'Your answer' }).boundingBox())!;
  const from = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  const to = { x: list.x + list.width / 2, y: list.y + list.height - 3 };
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / 10, from.y + ((to.y - from.y) * i) / 10);
  }
  await page.mouse.up();
}

async function wrongCheck(page: Page) {
  await drag(page, 'x');
  for (const id of ANSWER) await block(page, id).click();
  await lab(page).getByRole('button', { name: 'Check' }).click();
  await expect(lab(page)).toHaveAttribute('data-marks', 'problem:x');
}

test.describe('puzzle motion', () => {
  test.beforeEach(async ({ page }, info) => {
    test.skip(!info.project.name.startsWith('desktop'), 'pointer drag runs on desktop');
    await watch(page);
    await page.goto('/dev/puzzle');
    await expect(lab(page)).toHaveAttribute('data-hydrated', 'true');
  });

  test('a drop animates only transform and opacity, on duration tokens', async ({ page }) => {
    await drag(page, 'a');
    await expect(lab(page)).toHaveAttribute('data-placed', 'a');
    await page.waitForTimeout(400);
    const all = await seen(page);
    expect(all.length).toBeGreaterThan(0);
    for (const s of all) {
      expect(s.props.every((p) => p === 'transform' || p === 'opacity'), JSON.stringify(s)).toBe(true);
      expect(DURATIONS, JSON.stringify(s)).toContain(s.duration);
    }
    // The lift and the snap both transform.
    expect(all.filter((s) => s.props.includes('transform')).length).toBeGreaterThanOrEqual(2);
  });

  test('the ghost is removed after the snap', async ({ page }) => {
    await drag(page, 'a');
    await expect(page.locator('[data-ghost]')).toHaveCount(0, { timeout: 2000 });
  });

  test('the blocks after the placeholder slide (FLIP), height never animates', async ({ page }) => {
    for (const id of ['a', 'b']) {
      await block(page, id).click();
    }
    await page.waitForTimeout(300);
    const b = (await block(page, 'c').boundingBox())!;
    const first = (await block(page, 'a').boundingBox())!;
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
    await page.mouse.down();
    await page.mouse.move(first.x + first.width / 2, first.y + 4, { steps: 8 });
    await expect.poll(async () => (await seen(page)).some((s) => s.props.join() === 'transform')).toBe(true);
    await page.mouse.up();
    for (const s of await seen(page)) expect(s.props).not.toContain('height');
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('after a drop and a wrong Check, only opacity animates', async ({ page }) => {
      await wrongCheck(page);
      await page.waitForTimeout(400);
      const all = await seen(page);
      expect(all.length).toBeGreaterThan(0); // the marker fade
      for (const s of all) expect(s.props, JSON.stringify(s)).toEqual(['opacity']);
    });

    test('the ghost still follows the finger and goes away on drop', async ({ page }) => {
      const b = (await block(page, 'a').boundingBox())!;
      await page.mouse.move(b.x + 20, b.y + 10);
      await page.mouse.down();
      await page.mouse.move(b.x + 120, b.y - 100, { steps: 6 });
      const ghost = page.locator('[data-ghost]');
      await expect(ghost).toHaveCount(1);
      const g1 = (await ghost.boundingBox())!;
      await page.mouse.move(b.x + 220, b.y - 60, { steps: 6 });
      const g2 = (await ghost.boundingBox())!;
      expect(g2.x).toBeGreaterThan(g1.x + 50);
      await page.mouse.up();
      await expect(ghost).toHaveCount(0);
    });
  });
});
