import { act } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { draftKey } from '../draft';
import { createHarness, newIO } from './test-harness';
import type { IO } from './test-harness';

let h: ReturnType<typeof createHarness>;
beforeEach(() => {
  h = createHarness();
});
afterEach(() => h.unmount());

const block = (id: string) => h.container.querySelector<HTMLButtonElement>(`[data-block-id="${id}"]`)!;
const placedCount = () => h.container.querySelectorAll('[aria-label^="Placed"]').length;
const puzzles = (io: IO) => h.events(io, 'lesson.puzzle');
const dialogButton = (name: string) => [...h.dialog()!.querySelectorAll('button')].find((b) => b.textContent === name)!;
async function place(order: string[]) {
  // detail 1 is a pointer tap; a click with detail 0 is the keyboard's Enter
  for (const id of order) {
    await act(async () => {
      block(id).dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    });
  }
  await h.settle();
}
async function openBuild(io: IO) {
  await h.mount(io);
  await h.goTo('fx-build');
}

describe('Build step', () => {
  test('the right order logs a solved check and Continue moves on', async () => {
    const io = newIO();
    await openBuild(io);
    expect(h.h1()).toBe('Put the pieces of put(key, value) in order');
    expect(h.footerButton('Check').disabled).toBe(true);
    await place(['a', 'b', 'c', 'd', 'g', 'e', 'f']);
    await h.click(h.footerButton('Check'));
    expect(puzzles(io)).toEqual([
      expect.objectContaining({ puzzleId: 'fx-build', correct: true, attempt: 1, hintsUsed: 0, revealed: false }),
    ]);
    expect(h.dialog()!.querySelector('h2')!.textContent).toBe('That works.');
    await h.click(dialogButton('Continue'));
    expect(h.h1()).toBe('Hanging a coat');
  });

  test('a wrong order opens Not quite with the rule, Try again keeps the blocks, and the next check is attempt 2', async () => {
    const io = newIO();
    await openBuild(io);
    // append (e) after the resize check (f): breaks "e before f"
    await place(['a', 'b', 'c', 'd', 'g', 'f', 'e']);
    await h.click(h.footerButton('Check'));
    expect(puzzles(io)[0]).toMatchObject({ correct: false, attempt: 1 });
    const dialog = h.dialog()!;
    expect(dialog.querySelector('h2')!.textContent).toBe('Not quite.');
    expect(dialog.textContent).toContain('Append before resizing');
    await h.click(dialogButton('Try again'));
    expect(h.h1()).toBe('Put the pieces of put(key, value) in order');
    expect(placedCount()).toBe(7);
    await h.click(h.footerButton('Check'));
    expect(puzzles(io)[1]).toMatchObject({ correct: false, attempt: 2 });
  });

  test('placing the distractor fails with it marked', async () => {
    const io = newIO();
    await openBuild(io);
    await place(['a', 'b', 'c', 'd', 'e', 'g', 'x']);
    await h.click(h.footerButton('Check'));
    expect(puzzles(io)[0]).toMatchObject({ correct: false });
    expect(h.dialog()!.textContent).toContain('Your blocks stay where they are. The highlighted one is the problem.');
    expect(block('x').getAttribute('aria-label') ?? block('x').textContent).toBeTruthy();
    expect(h.container.textContent).toContain('Problem block');
  });

  test('a remount restores the order, and a stale draft drops unknown blocks', async () => {
    const io = newIO();
    await openBuild(io);
    await place(['a', 'b']);
    await h.remount(io);
    expect(h.h1()).toBe('Put the pieces of put(key, value) in order');
    expect(h.container.querySelectorAll('[data-block-id]')).toHaveLength(8);
    expect(placedCount()).toBe(2);

    const io2 = newIO();
    await io2.setMeta(
      draftKey('fx-lesson'),
      JSON.stringify({ v: 1, picks: {}, placed: { 'fx-build': ['a', 'zz'] }, hints: {}, revealedProbes: [], seeFrames: {}, seeDone: [], practice: null }),
    );
    await h.remount(io2);
    await h.goTo('fx-build');
    expect(placedCount()).toBe(1);
  });

  test('the third hint reveals: one event, the answer shown, the puzzle locked', async () => {
    const io = newIO();
    await openBuild(io);
    for (let i = 0; i < 3; i++) await h.click(h.button(/hint|answer/i));
    expect(puzzles(io)).toEqual([
      expect.objectContaining({ puzzleId: 'fx-build', revealed: true, correct: false, attempt: 1, hintsUsed: 2 }),
    ]);
    expect(placedCount()).toBe(7);
    expect(h.container.textContent).toContain('Here is one correct order');
    expect(block('a').getAttribute('aria-disabled')).toBe('true');
    expect(h.footerButton('Continue').disabled).toBe(false);
    expect(h.dialog()?.open ?? false).toBe(false);
  });
});
