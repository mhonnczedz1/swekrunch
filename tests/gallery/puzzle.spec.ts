import { expect, test, type Locator, type Page } from '@playwright/test';

const ANSWER = ['a', 'b', 'c', 'd', 'e', 'g', 'f'];
// Another valid order (g and e may swap): the drag test uses it.
const POINTER_ORDER = ['a', 'b', 'c', 'd', 'g', 'e', 'f'];

type TouchType = 'touchStart' | 'touchMove' | 'touchEnd';

const lab = (page: Page) => page.locator('[data-puzzle-lab]');
const block = (page: Page, id: string) => lab(page).locator(`[data-block-id="${id}"]`);
const answerList = (page: Page) => lab(page).getByRole('list', { name: 'Your answer' });
const placed = async (page: Page) => (await lab(page).getAttribute('data-placed')) ?? '';
const check = (page: Page) => lab(page).getByRole('button', { name: 'Check' });

async function logOf(page: Page): Promise<{ type: string; payload: Record<string, unknown> }[]> {
  return JSON.parse((await lab(page).getAttribute('data-log')) ?? '[]');
}

async function center(l: Locator) {
  const b = await l.boundingBox();
  if (!b) throw new Error('no box');
  return { x: b.x + b.width / 2, y: b.y + b.height / 2, b };
}

/** A point inside the answer area, below its last block, so a drop lands at the end. */
async function answerEnd(page: Page) {
  const b = (await answerList(page).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height - 3 };
}

async function mouseDrag(page: Page, id: string, to: { x: number; y: number }) {
  const from = await center(block(page, id));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) {
    await page.mouse.move(from.x + ((to.x - from.x) * i) / 10, from.y + ((to.y - from.y) * i) / 10);
  }
  await page.mouse.up();
}

async function touchDrag(page: Page, id: string, to: { x: number; y: number }) {
  const cdp = await page.context().newCDPSession(page);
  const from = await center(block(page, id));
  const send = (type: TouchType, pt?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [{ x: pt.x, y: pt.y }] : [] });
  await send('touchStart', from);
  for (let i = 1; i <= 10; i++) {
    await send('touchMove', {
      x: from.x + ((to.x - from.x) * i) / 10,
      y: from.y + ((to.y - from.y) * i) / 10,
    });
  }
  await send('touchEnd');
  await cdp.detach();
}

test.describe('puzzle lab', () => {
  test.beforeEach(async ({ page }) => {
    const res = await page.goto('/dev/puzzle');
    expect(res?.status()).toBe(200);
    await expect(lab(page)).toHaveAttribute('data-hydrated', 'true');
  });

  test('pointer: drag all seven in, check, solved', async ({ page }, info) => {
    test.skip(!info.project.name.startsWith('desktop'), 'pointer drag runs on desktop');
    for (const id of POINTER_ORDER) await mouseDrag(page, id, await answerEnd(page));
    await expect.poll(() => placed(page)).toBe(POINTER_ORDER.join(','));
    await check(page).click();
    await expect(lab(page)).toHaveAttribute('data-marks', 'solved');
    const events = (await logOf(page)).filter((e) => e.type === 'lesson.puzzle');
    expect(events).toHaveLength(1);
    expect(events[0].payload).toMatchObject({ correct: true, attempt: 1 });
  });

  test('pointer: reorder, and drag a block out', async ({ page }, info) => {
    test.skip(!info.project.name.startsWith('desktop'), 'pointer drag runs on desktop');
    for (const id of ANSWER) await mouseDrag(page, id, await answerEnd(page));
    await expect.poll(() => placed(page)).toBe(ANSWER.join(','));
    const g = (await block(page, 'g').boundingBox())!;
    await mouseDrag(page, 'f', { x: g.x + g.width / 2, y: g.y + 3 });
    await expect.poll(() => placed(page)).toBe('a,b,c,d,e,f,g');

    await mouseDrag(page, 'x', await answerEnd(page));
    await expect.poll(() => placed(page)).toBe('a,b,c,d,e,f,g,x');
    const ab = (await answerList(page).boundingBox())!;
    await mouseDrag(page, 'x', { x: 5, y: ab.y + 40 });
    await expect.poll(() => placed(page)).toBe('a,b,c,d,e,f,g');
    await expect(lab(page).getByRole('list', { name: 'Blocks' }).locator('[data-block-id="x"]')).toHaveCount(1);
  });

  test('touch: solve by drag without scrolling, and a swipe on the text scrolls', async ({ page }, info) => {
    test.skip(!['phone', 'phone-dark'].includes(info.project.name), 'CDP touch is Chromium only');
    for (const id of ANSWER) {
      await page.evaluate(() => window.scrollTo(0, 0));
      const before = await page.evaluate(() => window.scrollY);
      await touchDrag(page, id, await answerEnd(page));
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
    }
    await expect.poll(() => placed(page)).toBe(ANSWER.join(','));
    await check(page).click();
    await expect(lab(page)).toHaveAttribute('data-marks', 'solved');

    await page.evaluate(() => window.scrollTo(0, 0));
    const prompt = await center(lab(page).locator('[data-prompt]'));
    const cdp = await page.context().newCDPSession(page);
    const send = (type: TouchType, y?: number) =>
      cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: prompt.x, y }] });
    await send('touchStart', prompt.y);
    for (let i = 1; i <= 10; i++) await send('touchMove', prompt.y - i * 15);
    await send('touchEnd');
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  });

  test('tap: add the seven in order, check, solved', async ({ page }) => {
    for (const id of ANSWER) await block(page, id).click();
    await expect.poll(() => placed(page)).toBe(ANSWER.join(','));
    await check(page).click();
    await expect(lab(page)).toHaveAttribute('data-marks', 'solved');
    expect((await logOf(page)).filter((e) => e.type === 'lesson.puzzle')).toHaveLength(1);
  });

  test('keyboard: pick up and drop each block at the end, check, solved', async ({ page }) => {
    const live = lab(page).locator('[aria-live="assertive"]');
    for (const id of ANSWER) {
      await block(page, id).focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      await expect(live).toContainText(/^Dropped .* at position \d+ of \d+\.$/);
    }
    await expect.poll(() => placed(page)).toBe(ANSWER.join(','));
    await check(page).click();
    await expect(lab(page)).toHaveAttribute('data-marks', 'solved');
  });

  test('a distractor is named, and so is the first broken rule', async ({ page }) => {
    for (const id of ['x', ...ANSWER]) await block(page, id).click();
    await check(page).click();
    await expect(lab(page)).toHaveAttribute('data-marks', 'problem:x');
    await lab(page).getByRole('button', { name: 'Clear' }).click();
    await expect(lab(page)).toHaveAttribute('data-placed', '');
    for (const id of ['b', 'a', 'c', 'd', 'e', 'g', 'f']) await block(page, id).click();
    await check(page).click();
    await expect(lab(page)).toHaveAttribute('data-marks', 'problem:b');
  });

  test('a cancelled drag leaves no ghost and changes nothing', async ({ page }, info) => {
    test.skip(!info.project.name.startsWith('desktop'), 'pointer drag runs on desktop');
    await block(page, 'a').click();
    const from = await center(block(page, 'b'));
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 20, from.y - 80, { steps: 5 });
    await expect(page.locator('[data-ghost]')).toHaveCount(1);
    await block(page, 'b').dispatchEvent('pointercancel', { pointerId: 1, bubbles: true });
    await expect(page.locator('[data-ghost]')).toHaveCount(0);
    expect(await placed(page)).toBe('a');
    await page.mouse.up();
    expect(await placed(page)).toBe('a');
  });

  test('three hints, a double click on the third: one reveal, locked', async ({ page }) => {
    await lab(page).getByRole('button', { name: 'Need a hint?' }).click();
    await lab(page).getByRole('button', { name: 'Another hint' }).click();
    await lab(page).getByRole('button', { name: 'Show the answer' }).dblclick();
    await expect(lab(page)).toHaveAttribute('data-level', '3');
    await expect(lab(page)).toHaveAttribute('data-placed', ANSWER.join(','));
    const log = await logOf(page);
    expect(log).toHaveLength(1);
    expect(log[0].payload.revealed).toBe(true);
    // aria-disabled makes Playwright wait forever, so force the click.
    await block(page, 'a').click({ force: true });
    expect(await placed(page)).toBe(ANSWER.join(','));
  });
});
