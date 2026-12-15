import { expect, test, type Page } from '@playwright/test';
import { motion } from '../../src/ui/motion/tokens';

const SECTION = '[data-section="motion"]';

test.describe('motion', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/gallery');
  });

  const normalize = (page: Page, easing: string) =>
    page.evaluate(
      (e) => document.createElement('div').animate([{ opacity: 0 }, { opacity: 1 }], { easing: e }).effect!.getTiming().easing,
      easing,
    );

  async function record(page: Page) {
    await page.evaluate(() => {
      const w = window as unknown as { __kf: string[][] };
      w.__kf = [];
      const orig = Element.prototype.animate;
      Element.prototype.animate = function (kf: Keyframe[], o?: KeyframeAnimationOptions) {
        w.__kf.push([...new Set((kf as Keyframe[]).flatMap((k) => Object.keys(k)).filter((p) => p !== 'offset' && p !== 'easing'))]);
        return orig.call(this, kf, o);
      };
    });
  }
  const recorded = (page: Page) => page.evaluate(() => (window as unknown as { __kf: string[][] }).__kf);

  for (const [k, ms] of Object.entries(motion.duration)) {
    test(`dur-${k} replays at ${ms}ms`, async ({ page }) => {
      const demo = page.locator(`${SECTION} [data-token="dur-${k}"]`);
      const timing = await demo.evaluate((d) => {
        d.querySelector('button')!.click();
        return d.querySelector('div')!.getAnimations().map((a) => (a.effect as KeyframeEffect).getTiming());
      });
      expect(timing).toHaveLength(1);
      expect(timing[0]!.duration).toBe(ms);
      expect(timing[0]!.easing).toBe(await normalize(page, motion.easing.out));
    });
  }

  for (const [k, easing] of Object.entries(motion.easing)) {
    test(`ease-${k} replays with its curve`, async ({ page }) => {
      const demo = page.locator(`${SECTION} [data-token="ease-${k}"]`);
      const timing = await demo.evaluate((d) => {
        d.querySelector('button')!.click();
        return d.querySelector('div')!.getAnimations().map((a) => (a.effect as KeyframeEffect).getTiming());
      });
      expect(timing).toHaveLength(1);
      expect(timing[0]!.easing).toBe(await normalize(page, easing));
    });
  }

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('every shared animation is an opacity fade', async ({ page }) => {
      await page.goto('/gallery');
      await record(page);
      // The feedback dialog.
      await page.locator('[data-section="feedback-dialog"]').getByRole('button', { name: 'Check' }).click();
      await expect(page.getByRole('dialog', { name: 'Not quite.' })).toBeVisible();
      const live = await page.evaluate(() =>
        document.getAnimations().flatMap((a) => (a.effect as KeyframeEffect).getKeyframes().flatMap((k) => Object.keys(k))),
      );
      for (const p of live.filter((p) => !['offset', 'easing', 'composite', 'computedOffset'].includes(p))) expect(p).toBe('opacity');
      await page.keyboard.press('Escape');
      await expect(page.getByRole('dialog', { name: 'Not quite.' })).toBeHidden();
      // A popover.
      await page.locator('[data-section="popover"] [data-building]').first().focus();
      await page.keyboard.press('Enter');
      await expect(page.locator('[data-section="popover"]').getByRole('dialog')).toBeVisible();
      // rise and land.
      await page.keyboard.press('Escape');
      await expect(page.locator('[data-section="popover"]').getByRole('dialog')).toBeHidden();
      for (const n of ['rise', 'land']) await page.locator(`${SECTION} [data-preset="${n}"]`).getByRole('button').click();
      const lists = await recorded(page);
      expect(lists.length).toBeGreaterThanOrEqual(4);
      for (const props of lists) expect(props).toEqual(['opacity']);
    });
  });

  test('Esc during the opening reverses the panel and does not advance', async ({ page }) => {
    const sec = page.locator('[data-section="feedback-dialog"]');
    const dialog = page.getByRole('dialog', { name: 'Not quite.' });
    // One in-page sequence keeps the timing exact: open, wait 60ms, send the dialog's cancel (what Esc does), then sample.
    const rates = await page.evaluate(async () => {
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const section = document.querySelector('[data-section="feedback-dialog"]')!;
      [...section.querySelectorAll('button')].find((b) => b.textContent === 'Check')!.click();
      while (!document.querySelector('dialog[open]')) await new Promise((r) => requestAnimationFrame(r));
      const d = document.querySelector('dialog[open]')!;
      const panel = d.querySelector('[data-sheet-panel]')!;
      // Wait until the opening is 60ms in (frame by frame, so a slow start does not skew it).
      while (Number(panel.getAnimations()[0]?.currentTime ?? 0) < 60) await new Promise((r) => requestAnimationFrame(r));
      d.dispatchEvent(new Event('cancel', { cancelable: true }));
      // React applies the close in an effect, so give it a few frames.
      for (let i = 0; i < 5 && !(panel.getAnimations()[0]?.playbackRate < 0); i++) await wait(16);
      return d.querySelector('[data-sheet-panel]')!.getAnimations().map((a) => a.playbackRate);
    });
    expect(rates).toHaveLength(1);
    expect(rates[0]!).toBeLessThan(0);
    await expect(dialog).toBeHidden({ timeout: motion.duration.base + 100 });
    await expect(sec.locator('[data-advanced="0"]')).toHaveCount(1);
  });

  test('tab switch, choice tap, and hint press start no Animation', async ({ page }) => {
    await page.locator('[data-section="tabs"]').getByRole('tab', { name: 'Go', exact: true }).click();
    await page.locator('[data-section="buttons"]').getByRole('button', { name: /Right answer/ }).click();
    await page.locator('[data-section="hints"]').getByRole('button', { name: 'Need a hint?' }).click();
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
  });
});
