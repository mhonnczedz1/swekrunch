import { expect, test, type Page } from '@playwright/test';

const ANSWER = ['a', 'b', 'c', 'd', 'e', 'g', 'f'];

type Kind =
  | 'hook'
  | 'explain'
  | 'see'
  | 'choice'
  | 'tf'
  | 'match'
  | 'build'
  | 'example'
  | 'probe'
  | 'rule'
  | 'workshop';

// Every step of the fixture lesson in order: what its kicker and heading say, and whether it draws a figure.
const STEPS: { kind: Kind; kicker: string; h1: string | RegExp; figure: boolean }[] = [
  { kind: 'hook', kicker: 'Fixture unit · Lesson 1 of 2', h1: 'Fixture lesson', figure: true },
  { kind: 'explain', kicker: 'Explain', h1: 'Why the name helps', figure: true },
  { kind: 'see', kicker: 'See it', h1: 'Watch the pegs fill', figure: true },
  { kind: 'choice', kicker: 'Check', h1: 'Which step finds a coat fastest?', figure: true },
  { kind: 'tf', kicker: 'Check', h1: 'Two coats can never share a peg.', figure: true },
  { kind: 'match', kicker: 'Check', h1: 'Match each word to its meaning.', figure: true },
  { kind: 'build', kicker: 'Build', h1: /Put the pieces of put/, figure: false },
  { kind: 'example', kicker: 'Worked example', h1: 'Hanging a coat', figure: true },
  { kind: 'probe', kicker: 'The interviewer asks', h1: /What happens when two names land on one peg\?/, figure: true },
  { kind: 'rule', kicker: 'Rule of thumb', h1: 'A name turns a search into one step.', figure: true },
  { kind: 'workshop', kicker: 'Workshop', h1: 'Research a company', figure: false },
];
const indexOf = (kind: Kind) => STEPS.findIndex((s) => s.kind === kind);

const lab = (page: Page) => page.locator('[data-lesson-lab]');
const main = (page: Page) => page.locator('[data-lesson-lab] main');
const h1 = (page: Page) => main(page).locator('h1');
const footerButton = (page: Page, name: string | RegExp) => page.locator('footer').getByRole('button', { name, exact: typeof name === 'string' });
const dialog = (page: Page) => page.getByRole('dialog');
const block = (page: Page, id: string) => main(page).locator(`[data-block-id="${id}"]`);

async function events(page: Page): Promise<{ type: string; payload: Record<string, unknown> }[]> {
  return JSON.parse((await lab(page).getAttribute('data-events')) ?? '[]');
}

async function open(page: Page, query = '?reset=1') {
  const res = await page.goto(`/dev/lesson${query}`);
  expect(res?.status()).toBe(200);
  await expect(lab(page)).toHaveAttribute('data-hydrated', 'true');
  await expect(h1(page)).toBeVisible();
}

async function expectStep(page: Page, kind: Kind) {
  const s = STEPS[indexOf(kind)]!;
  await expect(main(page)).toContainText(s.kicker);
  await expect(h1(page)).toHaveText(s.h1);
  await expect(h1(page)).toBeFocused();
}

/** Clicks the dialog's action (the answer is already in) and waits for it to go. */
async function dismissDialog(page: Page) {
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole('button', { name: 'Continue' }).click();
  await expect(dialog(page)).toBeHidden();
}

async function pickAndCheck(page: Page, kind: 'choice' | 'tf' | 'match' | 'build') {
  if (kind === 'choice') await main(page).getByRole('button', { name: 'Go to the peg with the name' }).click();
  if (kind === 'tf') await main(page).getByRole('button', { name: 'False', exact: true }).click();
  if (kind === 'match') {
    const group = main(page).getByRole('group', { name: 'Match each word to its meaning.' });
    const pairs: [string, string][] = [
      ['Peg', 'One slot'],
      ['Name', 'What you look up'],
      ['Coat', 'What you store'],
    ];
    for (const [l, r] of pairs) {
      await group.locator('ul').first().getByRole('button', { name: l, exact: true }).click();
      await group.locator('ul').nth(1).getByRole('button', { name: r, exact: true }).click();
    }
  }
  if (kind === 'build') for (const id of ANSWER) await block(page, id).click();
  await footerButton(page, 'Check').click();
}

/** Finishes the current step by mouse or tap and lands on the next one. */
async function advance(page: Page, kind: Kind, last = kind === 'workshop') {
  if (kind === 'see') {
    await main(page).getByRole('button', { name: 'Next frame' }).click();
    await main(page).getByRole('button', { name: 'Next frame' }).click();
  }
  if (kind === 'choice' || kind === 'tf' || kind === 'match' || kind === 'build') {
    await pickAndCheck(page, kind);
    await dismissDialog(page);
    return;
  }
  if (kind === 'probe') {
    await main(page).getByRole('button', { name: 'Reveal a strong answer' }).click();
    await main(page).getByRole('button', { name: 'Nailed it' }).click();
  }
  await footerButton(page, last ? 'Finish lesson' : 'Continue').click();
}

async function walkTo(page: Page, kind: Kind) {
  for (const s of STEPS.slice(0, indexOf(kind))) await advance(page, s.kind);
  await expectStep(page, kind);
}

async function finish(page: Page) {
  await walkTo(page, 'workshop');
  await advance(page, 'workshop');
  await expect(main(page)).toContainText('Lesson built');
}

test.describe('lesson lab', () => {
  test('every step kind shows its kicker, heading, and figure', async ({ page }) => {
    await open(page);
    for (const s of STEPS) {
      await expectStep(page, s.kind);
      const figures = main(page).locator('svg[role="img"]');
      const captions = main(page).locator('figcaption');
      if (s.figure) {
        expect(await figures.count(), `${s.kind} svg`).toBeGreaterThan(0);
        expect(await captions.count(), `${s.kind} figcaption`).toBeGreaterThan(0);
      } else {
        await expect(figures).toHaveCount(0);
      }
      await advance(page, s.kind);
    }
    await expect(main(page)).toContainText('Lesson built');
    await expect(h1(page)).toHaveText('Fixture lesson');
  });

  test('the matching check works by tap and by its selects', async ({ page }) => {
    await open(page);
    await walkTo(page, 'match');
    await expect(footerButton(page, 'Check')).toBeDisabled();
    const group = main(page).getByRole('group', { name: 'Match each word to its meaning.' });
    await group.getByLabel('Match for Peg').selectOption({ label: 'One slot' });
    await group.getByLabel('Match for Name').selectOption({ label: 'What you look up' });
    await expect(footerButton(page, 'Check')).toBeDisabled();
    await group.getByLabel('Match for Coat').selectOption({ label: 'What you store' });
    await footerButton(page, 'Check').click();
    await expect(dialog(page).getByRole('heading', { name: 'Nice.' })).toBeVisible();
    await dismissDialog(page);
    await expectStep(page, 'build');
  });

  test('the true or false check by tap, and a wrong tap is graded wrong', async ({ page }) => {
    await open(page);
    await walkTo(page, 'tf');
    await main(page).getByRole('button', { name: 'True', exact: true }).click();
    await footerButton(page, 'Check').click();
    await expect(dialog(page).getByRole('heading', { name: 'Not quite.' })).toBeVisible();
    await dismissDialog(page);
    await expectStep(page, 'match');
  });

  test.describe('the feedback modal', () => {
    async function wrongChoice(page: Page) {
      await open(page);
      await walkTo(page, 'choice');
      await main(page).getByRole('button', { name: 'Walk the whole row' }).click();
      await footerButton(page, 'Check').click();
      await expect(dialog(page).getByRole('heading', { name: 'Not quite.' })).toBeVisible();
    }

    test('Esc closes it without moving on, and focus returns to the footer button', async ({ page }) => {
      await wrongChoice(page);
      await page.keyboard.press('Escape');
      await expect(dialog(page)).toBeHidden();
      await expectStepStays(page);
      await expect(page.locator('footer button').filter({ hasText: /^(Check|Continue)$/ })).toBeFocused();
    });

    test('a tap outside closes it without moving on', async ({ page }) => {
      await wrongChoice(page);
      await page.mouse.click(5, 5);
      await expect(dialog(page)).toBeHidden();
      await expectStepStays(page);
    });

    test('Continue moves on', async ({ page }) => {
      await wrongChoice(page);
      await dismissDialog(page);
      await expectStep(page, 'tf');
    });

    async function expectStepStays(page: Page) {
      await expect(h1(page)).toHaveText(STEPS[indexOf('choice')]!.h1);
    }
  });

  test('one miss gives exactly one Again segment and step', async ({ page }) => {
    await open(page);
    const segments = page.getByRole('list', { name: 'Lesson progress' }).getByRole('button', { name: /, Again,/ });
    await expect(segments).toHaveCount(0);
    await walkTo(page, 'choice');
    await main(page).getByRole('button', { name: 'Walk the whole row' }).click();
    await footerButton(page, 'Check').click();
    await dismissDialog(page);
    await expect(segments).toHaveCount(1);
    await expect(page.getByRole('list', { name: 'Lesson progress' }).getByRole('button')).toHaveCount(STEPS.length + 1);
    // Play on to the end: the Again step comes last, once.
    for (const kind of ['tf', 'match', 'build', 'example', 'probe', 'rule', 'workshop'] as const) await advance(page, kind, false);
    await expect(main(page)).toContainText('One more time');
    await expect(h1(page)).toHaveText('One more time: what finds a coat fastest?');
    await expect(main(page).locator('h1')).toHaveCount(1);
  });

  test('a reload on the Build step keeps the placed blocks and the hint', async ({ page }) => {
    await open(page);
    await walkTo(page, 'build');
    await main(page).getByRole('button', { name: 'Need a hint?' }).click();
    const hintText = (await main(page).locator('[data-hint], [role="status"]').allTextContents()).join('|');
    for (const id of ANSWER.slice(0, 3)) await block(page, id).click();
    const placed = () =>
      main(page).getByRole('list', { name: 'Your answer' }).locator('[data-block-id]').evaluateAll((els) => els.map((e) => e.getAttribute('data-block-id')));
    expect(await placed()).toEqual(ANSWER.slice(0, 3));
    // The draft saves after a short pause.
    await page.waitForTimeout(700);
    await open(page, '');
    await expectStep(page, 'build');
    expect(await placed()).toEqual(ANSWER.slice(0, 3));
    await expect(main(page).getByRole('button', { name: 'Another hint' })).toBeVisible();
    expect((await main(page).locator('[data-hint], [role="status"]').allTextContents()).join('|')).toBe(hintText);
  });

  test('keyboard only, from load to the finish screen', async ({ page }, info) => {
    test.skip(!['desktop', 'phone', 'desktop-dark', 'phone-dark'].includes(info.project.name), 'keyboard run is desktop and phone');
    await open(page);

    /** Tabs (or Shift+Tabs) until the target has focus. */
    async function tabTo(target: ReturnType<Page['locator']>, back = false) {
      for (let i = 0; i < 60; i++) {
        if (await target.evaluate((el) => el === document.activeElement)) return;
        await page.keyboard.press(back ? 'Shift+Tab' : 'Tab');
      }
      throw new Error(`never reached ${target}`);
    }
    const mainBtn = (name: string) => main(page).getByRole('button', { name, exact: true });
    const footerBtn = (name: string) => page.locator('footer').getByRole('button', { name, exact: true });
    const pressIn = async (target: ReturnType<Page['locator']>, key = 'Enter') => {
      await tabTo(target);
      await page.keyboard.press(key);
    };
    const keyDialogContinue = async () => {
      await expect(dialog(page)).toBeVisible();
      await expect(dialog(page).getByRole('button', { name: 'Continue' })).toBeFocused();
      await page.keyboard.press('Enter');
      await expect(dialog(page)).toBeHidden();
    };

    await expectStep(page, 'hook');
    await pressIn(footerBtn('Continue'));

    await expectStep(page, 'explain');
    await tabTo(footerBtn('Continue'));
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator(':focus')).not.toHaveText('Continue');
    await tabTo(footerBtn('Continue'));
    await page.keyboard.press('Space');

    await expectStep(page, 'see');
    await pressIn(mainBtn('Next frame'));
    await page.keyboard.press('Space');
    await pressIn(footerBtn('Continue'));

    await expectStep(page, 'choice');
    await pressIn(mainBtn('Go to the peg with the name'), 'Space');
    await pressIn(footerBtn('Check'));
    await keyDialogContinue();

    await expectStep(page, 'tf');
    await pressIn(mainBtn('False'), 'Space');
    await pressIn(footerBtn('Check'));
    await keyDialogContinue();

    await expectStep(page, 'match');
    // Type-ahead passes through other options on its way, and a pass can take a match from another row,
    // so a second round fixes any row that lost its match.
    for (let round = 0; round < 2; round++) {
      for (const [l, r] of [
        ['Peg', 'One slot'],
        ['Name', 'What you look up'],
        ['Coat', 'What you store'],
      ]) {
        const select = main(page).getByLabel(`Match for ${l}`);
        if ((await select.evaluate((el) => (el as HTMLSelectElement).selectedOptions[0]?.text)) === r) continue;
        await tabTo(select);
        await page.keyboard.type(r!);
      }
    }
    for (const [l, r] of [
      ['Peg', 'One slot'],
      ['Name', 'What you look up'],
      ['Coat', 'What you store'],
    ]) {
      await expect(main(page).getByLabel(`Match for ${l}`).locator('option:checked')).toHaveText(r!);
    }
    await pressIn(footerBtn('Check'));
    await keyDialogContinue();

    await expectStep(page, 'build');
    for (const id of ANSWER) {
      await tabTo(block(page, id));
      await page.keyboard.press('Enter');
      await page.keyboard.press('Enter');
      await expect(main(page).locator('[aria-live="assertive"]')).toContainText(/^Dropped .* at position \d+ of \d+\.$/);
    }
    await pressIn(footerBtn('Check'));
    await keyDialogContinue();

    await expectStep(page, 'example');
    await tabTo(main(page).getByRole('tab', { name: 'Pseudo' }));
    await page.keyboard.press('ArrowRight');
    await expect(main(page).getByRole('tab', { selected: true })).not.toHaveText('Pseudo');
    await pressIn(footerBtn('Continue'));

    await expectStep(page, 'probe');
    await pressIn(mainBtn('Reveal a strong answer'));
    await pressIn(mainBtn('Nailed it'));
    await pressIn(footerBtn('Continue'));

    await expectStep(page, 'rule');
    await pressIn(footerBtn('Continue'));

    await expectStep(page, 'workshop');
    await pressIn(footerBtn('Finish lesson'));
    await expect(main(page)).toContainText('Lesson built');
    await expect(h1(page)).toBeFocused();
  });

  test('the finish screen opens at the top, and Back to path works', async ({ page }) => {
    await open(page);
    await page.evaluate(() => window.scrollTo(0, 300));
    await finish(page);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    await expect(main(page)).toContainText('1 rule saved to your cheat sheet · Fixture unit: 1 of 2 built');
    expect((await events(page)).filter((e) => e.type === 'lesson.done')).toHaveLength(1);
    const back = page.getByRole('link', { name: 'Back to path' });
    await expect(back).toHaveAttribute('href', '/dev/lesson');
    await back.click();
    await expect(page).toHaveURL(/\/dev\/lesson$/);
    // Back on the path page, the lesson is built, so it opens as Practice at the first step.
    await open(page, '');
    await expectStep(page, 'hook');
    expect((await events(page)).filter((e) => e.type === 'lesson.done')).toHaveLength(1);
  });

  test('text at 200% never scrolls sideways on any step', async ({ page }, info) => {
    test.skip(!info.project.name.startsWith('phone'), 'phone projects only');
    await open(page);
    await page.addStyleTag({ content: 'html { font-size: 32px !important; }' });
    const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
    for (const s of STEPS) {
      await expectStep(page, s.kind);
      expect(await fits(), `${s.kind} fits`).toBe(true);
      await advance(page, s.kind);
    }
    await expect(main(page)).toContainText('Lesson built');
    expect(await fits(), 'finish fits').toBe(true);
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('every running animation only changes opacity', async ({ page }) => {
      await open(page);
      const offenders = () =>
        page.evaluate(() =>
          document
            .getAnimations()
            .flatMap((a) => {
              const frames = a.effect && 'getKeyframes' in a.effect ? (a.effect as KeyframeEffect).getKeyframes() : [];
              const props = new Set(frames.flatMap((f) => Object.keys(f)));
              for (const skip of ['offset', 'easing', 'composite', 'computedOffset']) props.delete(skip);
              return [...props].filter((p) => p !== 'opacity');
            }),
        );
      expect(await offenders()).toEqual([]);
      await walkTo(page, 'choice');
      await main(page).getByRole('button', { name: 'Walk the whole row' }).click();
      await footerButton(page, 'Check').click();
      await expect(dialog(page)).toBeVisible();
      expect(await offenders()).toEqual([]);
      await dismissDialog(page);
      expect(await offenders()).toEqual([]);
    });
  });
});
