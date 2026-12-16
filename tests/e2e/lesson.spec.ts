import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

const URL = '/learn/data-structures/hash-maps/collisions-and-load-factor';
const LESSON = 'collisions-and-load-factor';
const RIGHT = '0.875, and yes, it resizes';
const WRONG = '1.14, and yes, it resizes';
const AGAIN_RIGHT = '0.8125, and yes, it resizes';
const ANSWER = ['a', 'b', 'c', 'd', 'e', 'g', 'f'];
// Another valid order (g and e may swap): the drag tests use it.
const POINTER_ORDER = ['a', 'b', 'c', 'd', 'g', 'e', 'f'];

type TouchType = 'touchStart' | 'touchMove' | 'touchEnd';

async function open(page: Page): Promise<void> {
  await page.goto(URL);
  await page.waitForFunction(() => window.__swkStore?.getStatus().state === 'ready', null, { timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
}

const dialog = (page: Page) => page.getByRole('dialog');
const footerButton = (page: Page, name: string | RegExp) => page.locator('footer').getByRole('button', { name, exact: typeof name === 'string' });
const kicker = (page: Page, text: string) => expect(page.locator('main')).toContainText(text);

/** The footer's primary button: Continue, Check, or Finish lesson. */
async function next(page: Page): Promise<void> {
  await footerButton(page, /^(Continue|Check|Finish lesson)$/).click();
}

/** Moves forward over a reading step (hook, explain). */
async function advanceTo(page: Page, kickerText: string): Promise<void> {
  await next(page);
  await kicker(page, kickerText);
}

async function stepThroughSee(page: Page): Promise<void> {
  const nextFrame = page.getByRole('button', { name: 'Next frame' });
  while (await nextFrame.isEnabled()) await nextFrame.click();
  await expect(footerButton(page, 'Continue')).toBeEnabled();
}

const block = (page: Page, id: string) => page.locator(`[data-block-id="${id}"]`);
const answerList = (page: Page) => page.getByRole('list', { name: 'Your answer' });
const placed = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('[aria-label="Your answer"] [data-block-id]')].map((e) => e.getAttribute('data-block-id')).join(','),
  );

async function playToCheck(page: Page): Promise<void> {
  await open(page);
  await advanceTo(page, 'Explain');
  await advanceTo(page, 'Explain');
  await advanceTo(page, 'See it');
  await stepThroughSee(page);
  await advanceTo(page, 'Check');
}

async function answerCheck(page: Page, text: string, expectedTitle: string): Promise<void> {
  await page.getByRole('button', { name: text }).click();
  await footerButton(page, 'Check').click();
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).getByRole('heading')).toHaveText(expectedTitle);
}

async function closeDialog(page: Page): Promise<void> {
  await dialog(page).getByRole('button', { name: 'Continue' }).click();
  await expect(dialog(page)).toBeHidden();
}

async function tapSolve(page: Page): Promise<void> {
  for (const id of ANSWER) await block(page, id).click();
  await expect.poll(() => placed(page)).toBe(ANSWER.join(','));
}

async function playBuildOnward(page: Page): Promise<void> {
  await tapSolve(page);
  await footerButton(page, 'Check').click();
  await expect(dialog(page).getByRole('heading')).toHaveText('That works.');
  await dialog(page).getByRole('button', { name: 'Continue' }).click();
  await kicker(page, 'Worked example');
}

async function playProbeAndRule(page: Page): Promise<void> {
  await next(page);
  await kicker(page, 'The interviewer asks');
  await page.getByRole('button', { name: 'Reveal a strong answer' }).click();
  await page.getByRole('button', { name: 'Nailed it' }).click();
  await next(page);
  await kicker(page, 'Rule of thumb');
}

async function lessonStatus(page: Page): Promise<string | undefined> {
  return page.evaluate(
    async (id) => ((await window.__swkStore!.query('lessons')) as { lessons: Record<string, { status: string }> }).lessons[id]?.status,
    LESSON,
  );
}
type Runs = { runs: Record<string, { checks: Record<string, unknown>; agains: Record<string, unknown>; puzzles: Record<string, unknown>; probes: Record<string, string>; done: boolean }> };
const runOf = (page: Page) =>
  page.evaluate(async (id) => ((await window.__swkStore!.query('lessonRuns')) as Runs).runs[id], LESSON);

/** The draft is written 300 ms after the last change: wait until the Build step's blocks are on disk. */
async function draftHas(page: Page, count: number): Promise<void> {
  await expect
    .poll(() =>
      page.evaluate(async (id) => {
        const text = await window.__swkStore!.getMeta(`ext.lesson-draft.${id}` as `ext.${string}`);
        return text ? ((JSON.parse(text) as { placed: Record<string, string[]> }).placed['put-order']?.length ?? 0) : -1;
      }, LESSON),
    )
    .toBe(count);
}

async function center(l: Locator) {
  const b = await l.boundingBox();
  if (!b) throw new Error('no box');
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
async function answerEnd(page: Page) {
  const b = (await answerList(page).boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height - 3 };
}
async function mouseDrag(page: Page, id: string, to: { x: number; y: number }) {
  const from = await center(block(page, id));
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  for (let i = 1; i <= 10; i++) await page.mouse.move(from.x + ((to.x - from.x) * i) / 10, from.y + ((to.y - from.y) * i) / 10);
  await page.mouse.up();
}
async function touchDrag(page: Page, id: string, to: { x: number; y: number }) {
  const cdp = await page.context().newCDPSession(page);
  const from = await center(block(page, id));
  const send = (type: TouchType, pt?: { x: number; y: number }) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pt ? [{ x: pt.x, y: pt.y }] : [] });
  await send('touchStart', from);
  for (let i = 1; i <= 10; i++) await send('touchMove', { x: from.x + ((to.x - from.x) * i) / 10, y: from.y + ((to.y - from.y) * i) / 10 });
  await send('touchEnd');
  await cdp.detach();
}

async function toBuild(page: Page): Promise<void> {
  await playToCheck(page);
  await answerCheck(page, RIGHT, 'Nice.');
  await closeDialog(page);
  await kicker(page, 'Build');
}

test('end to end: hook to finish, with the lesson built and the answers saved', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Collisions and load factor');
  await expect(page.locator('nav[aria-label="Main"]')).toHaveCount(0);
  await advanceTo(page, 'Explain');
  await advanceTo(page, 'Explain');
  await advanceTo(page, 'See it');
  await expect(footerButton(page, 'Continue')).toBeDisabled();
  await stepThroughSee(page);
  await advanceTo(page, 'Check');
  await answerCheck(page, RIGHT, 'Nice.');
  await closeDialog(page);
  await kicker(page, 'Build');
  await playBuildOnward(page);
  await playProbeAndRule(page);
  await expect(page.getByText('Saved to your cheat sheet')).toBeVisible();
  await next(page);

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Collisions and load factor');
  await expect(page.getByText('Lesson built')).toBeVisible();
  await expect.poll(() => lessonStatus(page)).toBe('built');
  const run = await runOf(page);
  expect(Object.keys(run!.checks)).toEqual(['lf-check-1']);
  expect(Object.keys(run!.puzzles)).toEqual(['put-order']);
  expect(run!.agains).toEqual({});
  expect(run!.probes).toEqual({ 'all-one-bucket': 'nailed' });
  expect(run!.done).toBe(true);
});

test('a wrong check answer gives exactly one Again step, and answering it finishes the lesson', async ({ page }) => {
  await playToCheck(page);
  await answerCheck(page, WRONG, 'Not quite.');
  await closeDialog(page);
  await kicker(page, 'Build');
  await playBuildOnward(page);
  await playProbeAndRule(page);
  await next(page);
  await kicker(page, 'One more time');
  await expect(page.locator('header [aria-label="Lesson progress"] li')).toHaveCount(10); // the nine steps plus Again
  await answerCheck(page, AGAIN_RIGHT, 'Nice.');
  await closeDialog(page);
  await expect(page.getByText('Lesson built')).toBeVisible();
  await expect.poll(() => lessonStatus(page)).toBe('built');
  const run = await runOf(page);
  expect(Object.keys(run!.checks)).toEqual(['lf-check-1']);
  expect(Object.keys(run!.agains)).toEqual(['lf-check-1']);
});

test.describe('the feedback modal', () => {
  test('Esc and a backdrop tap close it, and Continue moves on', async ({ page }) => {
    await playToCheck(page);
    await answerCheck(page, RIGHT, 'Nice.');
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    await kicker(page, 'Check'); // dismissing does not advance
    await expect(footerButton(page, 'Continue')).toBeEnabled(); // answered: the button now moves on
  });

  test('a backdrop tap dismisses, and Continue then moves on', async ({ page }) => {
    await playToCheck(page);
    await answerCheck(page, RIGHT, 'Nice.');
    await page.mouse.click(4, 4); // the ::backdrop belongs to the dialog element
    await expect(dialog(page)).toBeHidden();
    await kicker(page, 'Check');
    await footerButton(page, 'Continue').click();
    await kicker(page, 'Build');
  });

  test('Continue closes the sheet and advances', async ({ page }) => {
    await toBuild(page);
  });

  test('Try again on a wrong puzzle keeps the blocks', async ({ page }) => {
    await toBuild(page);
    const wrong = ['b', 'a', 'c', 'd', 'e', 'g', 'f'];
    for (const id of wrong) await block(page, id).click();
    await footerButton(page, 'Check').click();
    await expect(dialog(page).getByRole('heading')).toHaveText('Not quite.');
    await dialog(page).getByRole('button', { name: 'Try again' }).click();
    await expect(dialog(page)).toBeHidden();
    await kicker(page, 'Build');
    expect(await placed(page)).toBe(wrong.join(','));
  });
});

test('resume: closing on the Build step and reopening returns to the same step and blocks', async ({ page, context }) => {
  await toBuild(page);
  for (const id of ['a', 'b', 'c']) await block(page, id).click();
  await expect.poll(() => placed(page)).toBe('a,b,c');
  await draftHas(page, 3);
  await page.close();

  const again = await context.newPage();
  await open(again);
  await kicker(again, 'Build');
  expect(await placed(again)).toBe('a,b,c');
});

test.describe('the puzzle in the real lesson', () => {
  test('pointer drag (desktop)', async ({ page }, info) => {
    test.skip(!info.project.name.startsWith('desktop'), 'pointer drag runs on desktop');
    await toBuild(page);
    for (const id of POINTER_ORDER) await mouseDrag(page, id, await answerEnd(page));
    await expect.poll(() => placed(page)).toBe(POINTER_ORDER.join(','));
    await footerButton(page, 'Check').click();
    await expect(dialog(page).getByRole('heading')).toHaveText('That works.');
  });

  test('touch drag through CDP (phone)', async ({ page }, info) => {
    test.skip(!['phone', 'phone-dark'].includes(info.project.name), 'CDP touch is Chromium only');
    await toBuild(page);
    for (const id of ANSWER) {
      // Bring the block above the sticky footer while the answer area stays on screen (a drag doesn't scroll).
      await page.evaluate(
        ([blockId]) => {
          window.scrollTo(0, 0);
          const b = document.querySelector(`[data-block-id="${blockId}"]`)!.getBoundingClientRect();
          const footer = document.querySelector('footer')!.getBoundingClientRect();
          const limit = Math.min(footer.top, window.innerHeight) - 12;
          if (b.bottom > limit) window.scrollBy(0, b.bottom - limit);
        },
        [id],
      );
      await touchDrag(page, id, await answerEnd(page));
      await expect.poll(() => placed(page)).toContain(id);
    }
    await expect.poll(() => placed(page)).toBe(ANSWER.join(','));
    await footerButton(page, 'Check').click();
    await expect(dialog(page).getByRole('heading')).toHaveText('That works.');
  });

  test('keyboard: pick up and drop each block at the end', async ({ page }) => {
    await toBuild(page);
    const live = page.locator('.visually-hidden[aria-live="assertive"]');
    for (const id of ANSWER) {
      await block(page, id).focus();
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      await expect(live).toContainText(/^Dropped .* at position \d+ of \d+\.$/);
    }
    await expect.poll(() => placed(page)).toBe(ANSWER.join(','));
    await footerButton(page, 'Check').click();
    await expect(dialog(page).getByRole('heading')).toHaveText('That works.');
  });
});

test('the example language sticks across a reload', async ({ page }) => {
  await toBuild(page);
  await playBuildOnward(page);
  await page.getByRole('tab', { name: 'Go' }).click();
  await expect(page.getByRole('tab', { name: 'Go' })).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => page.evaluate(async () => ((await window.__swkStore!.query('prefs')) as { exampleLang: string }).exampleLang)).toBe('go');
  await page.reload();
  await page.waitForFunction(() => window.__swkStore?.getStatus().state === 'ready');
  await kicker(page, 'Worked example');
  await expect(page.getByRole('tab', { name: 'Go' })).toHaveAttribute('aria-selected', 'true');
});

test('keyboard only: start to finish', async ({ page }, info) => {
  test.skip(!['desktop', 'phone'].includes(info.project.name), 'runs on desktop and phone');
  await open(page);
  const press = (key: string) => page.keyboard.press(key);
  const primary = footerButton(page, /^(Continue|Check|Finish lesson)$/);
  /** Focus the footer's primary button and press Enter. */
  const activate = async () => {
    await expect(primary).toBeEnabled();
    await primary.focus();
    await press('Enter');
  };
  await activate();
  await kicker(page, 'Explain');
  await activate();
  await activate();
  await kicker(page, 'See it');
  const nextFrame = page.getByRole('button', { name: 'Next frame' });
  while (await nextFrame.isEnabled()) {
    await nextFrame.focus();
    await press('Enter');
  }
  await activate();
  await kicker(page, 'Check');
  const option = page.getByRole('button', { name: RIGHT });
  await option.focus();
  await press('Enter');
  await activate();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Continue' }).focus();
  await press('Enter');
  await kicker(page, 'Build');
  const live = page.locator('.visually-hidden[aria-live="assertive"]');
  for (const id of ANSWER) {
    await block(page, id).focus();
    await press('Enter');
    await press('Enter');
    await expect(live).toContainText(/^Dropped .* at position \d+ of \d+\.$/);
  }
  await activate();
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Continue' }).focus();
  await press('Enter');
  await kicker(page, 'Worked example');
  await activate();
  await page.getByRole('button', { name: 'Reveal a strong answer' }).focus();
  await press('Enter');
  const rate = page.getByRole('button', { name: 'Partly' });
  await rate.focus();
  await press('Enter');
  await activate();
  await kicker(page, 'Rule of thumb');
  await activate();
  await expect(page.getByText('Lesson built')).toBeVisible();
  await expect.poll(() => lessonStatus(page)).toBe('built');
});

test('the finish screen opens scrolled to the top', async ({ page }) => {
  await open(page);
  await advanceTo(page, 'Explain');
  await advanceTo(page, 'Explain');
  await advanceTo(page, 'See it');
  await stepThroughSee(page);
  await advanceTo(page, 'Check');
  await answerCheck(page, RIGHT, 'Nice.');
  await closeDialog(page);
  await playBuildOnward(page);
  await playProbeAndRule(page);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await next(page);
  await expect(page.getByText('Lesson built')).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
