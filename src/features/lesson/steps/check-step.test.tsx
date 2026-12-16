import { act } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { FIXTURE_LESSON } from '../testing/fixture-lesson';
import { createHarness, newIO } from './test-harness';
import type { IO } from './test-harness';

let h: ReturnType<typeof createHarness>;
beforeEach(() => {
  h = createHarness();
});
afterEach(() => h.unmount());

const optionButton = (text: string) =>
  [...h.container.querySelectorAll('button')].find((b) => b.textContent === text)!;
const checks = (io: IO) => h.events(io, 'lesson.check');

async function wrongChoice(io: IO) {
  await h.mount(io);
  await h.goTo('fx-check-choice');
  await h.click(optionButton('Walk the whole row'));
  act(() => h.footerButton('Check').focus()); // a real click focuses the button; jsdom's does not
  await h.click(h.footerButton('Check'));
}

describe('Check step', () => {
  test('a wrong choice logs one check, opens the dialog, and adds an Again step', async () => {
    const io = newIO();
    await h.mount(io);
    await h.goTo('fx-check-choice');
    expect(h.button('Check').disabled).toBe(true);
    const before = h.segments();
    await h.click(optionButton('Walk the whole row'));
    await h.click(h.button('Check'));
    expect(checks(io)).toEqual([
      {
        lesson: 'fx-lesson',
        checkId: 'fx-check-choice',
        correct: false,
        attempt: 1,
        again: false,
        hintsUsed: 0,
        revealed: false,
        response: 'a',
      },
    ]);
    const dialog = h.dialog()!;
    expect(dialog.querySelector('h2')!.textContent).toBe('Not quite.');
    expect(dialog.textContent).toContain('Walking the row looks at every peg.');
    expect(dialog.textContent).toContain('This one comes back at the end.');
    expect(h.segments()).toBe(before + 1);
  });

  test('a double click on Check logs once and stays on the step', async () => {
    const io = newIO();
    await h.mount(io);
    await h.goTo('fx-check-choice');
    await h.click(optionButton('Walk the whole row'));
    const check = h.button('Check');
    await act(async () => {
      check.click();
      check.click();
    });
    await h.settle();
    expect(checks(io)).toHaveLength(1);
    expect(h.h1()).toBe('Which step finds a coat fastest?');
  });

  test('Esc closes the dialog, keeps the step, and returns focus to the footer button', async () => {
    const io = newIO();
    await wrongChoice(io);
    const stepsBefore = h.events(io, 'lesson.step').length;
    await act(async () => {
      h.dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }));
      h.dialog()!.dispatchEvent(new Event('close'));
    });
    await h.settle();
    expect(h.events(io, 'lesson.step')).toHaveLength(stepsBefore);
    expect(h.h1()).toBe('Which step finds a coat fastest?');
    expect(h.footerButton('Continue').disabled).toBe(false);
    expect(h.container.textContent).toContain('Your answer, not right');
    expect(h.container.textContent).toContain('Right answer');
    expect(document.activeElement).toBe(h.footerButton('Continue'));
  });

  test('Esc returns focus to the footer button when Safari left focus on the option that then locked', async () => {
    const io = newIO();
    await h.mount(io);
    await h.goTo('fx-check-choice');
    const option = optionButton('Walk the whole row');
    await h.click(option);
    act(() => option.focus()); // Safari does not focus the button it taps, so focus stays on the option
    await h.click(h.footerButton('Check'));
    await act(async () => {
      h.dialog()!.dispatchEvent(new Event('cancel', { cancelable: true }));
      h.dialog()!.dispatchEvent(new Event('close'));
    });
    await h.settle();
    expect(document.activeElement).toBe(h.footerButton('Continue'));
  });

  test('Continue in the dialog moves to the next step', async () => {
    const io = newIO();
    await wrongChoice(io);
    const action = [...h.dialog()!.querySelectorAll('button')].find((b) => b.textContent === 'Continue')!;
    await h.click(action);
    expect(h.h1()).toBe('Two coats can never share a peg.');
  });

  test('a right answer says Nice with no miss note and adds no Again step', async () => {
    const io = newIO();
    await h.mount(io);
    await h.goTo('fx-check-choice');
    const before = h.segments();
    await h.click(optionButton('Go to the peg with the name'));
    await h.click(h.button('Check'));
    expect(checks(io)[0]).toMatchObject({ correct: true, hintsUsed: 0, response: 'b' });
    expect(h.dialog()!.querySelector('h2')!.textContent).toBe('Nice.');
    expect(h.dialog()!.textContent).not.toContain('comes back');
    expect(h.segments()).toBe(before);
  });

  test('the Again step logs again: true, attempt 2, with the review note and no further step', async () => {
    const io = newIO();
    await wrongChoice(io);
    await h.click([...h.dialog()!.querySelectorAll('button')].find((b) => b.textContent === 'Continue')!);
    await h.goTo('fx-check-tf');
    // jump to the Again step (the last segment)
    const lastIndex = h.segments() - 1;
    await h.click(h.container.querySelectorAll('ol li button')[lastIndex]!);
    expect(h.h1()).toBe('One more time: what finds a coat fastest?');
    const total = h.segments();
    await h.click(optionButton('Checking every peg'));
    await h.click(h.button('Check'));
    expect(checks(io)[1]).toMatchObject({ again: true, attempt: 2, correct: false, checkId: 'fx-check-choice' });
    expect(h.dialog()!.textContent).toContain('This goes into your review deck.');
    expect(h.segments()).toBe(total);
  });

  test('two hints then a right answer logs hintsUsed 2', async () => {
    const io = newIO();
    await h.mount(io);
    await h.goTo('fx-check-choice');
    await h.click(h.button(/hint/i));
    await h.click(h.button(/hint/i));
    await h.click(optionButton('Go to the peg with the name'));
    await h.click(h.button('Check'));
    expect(checks(io)[0]).toMatchObject({ correct: true, hintsUsed: 2 });
  });

  test('the third press reveals: one event, the answer marked, Continue enabled, an Again step added', async () => {
    const io = newIO();
    await h.mount(io);
    await h.goTo('fx-check-choice');
    const before = h.segments();
    for (let i = 0; i < 3; i++) await h.click(h.button(/hint|answer/i));
    expect(checks(io)).toEqual([
      expect.objectContaining({ checkId: 'fx-check-choice', correct: false, revealed: true, hintsUsed: 2, again: false }),
    ]);
    expect(h.dialog()?.open ?? false).toBe(false);
    expect(h.footerButton('Continue').disabled).toBe(false);
    expect(h.segments()).toBe(before + 1);
  });

  test('a remount after a wrong answer shows the marks and one Again step; a pick survives a remount', async () => {
    const io = newIO();
    await wrongChoice(io);
    await h.remount(io);
    expect(h.h1()).toBe('Which step finds a coat fastest?');
    expect(h.footerButton('Continue').disabled).toBe(false);
    expect(h.dialog()?.open ?? false).toBe(false);
    expect(h.segments()).toBe(FIXTURE_LESSON.steps.length + 1);
    expect(h.container.textContent).toContain('Your answer, not right');
    expect(h.container.textContent).toContain('Right answer');
    await h.goTo('fx-check-tf');
    await h.click(optionButton('True'));
    await h.settle();
    await h.remount(io);
    expect(h.h1()).toBe('Two coats can never share a peg.');
    expect(optionButton('True').getAttribute('aria-pressed') ?? optionButton('True').getAttribute('aria-checked')).toBe('true');
  });

  test('true or false and matching checks each play through', async () => {
    const io = newIO();
    await h.mount(io);
    await h.goTo('fx-check-tf');
    await h.click(optionButton('True'));
    await h.click(h.button('Check'));
    expect(checks(io)[0]).toMatchObject({ checkId: 'fx-check-tf', correct: false, response: true });
    expect(h.dialog()!.textContent).toContain('Two names can land on the same peg');
    await h.click([...h.dialog()!.querySelectorAll('button')].find((b) => b.textContent === 'Continue')!);
    expect(h.h1()).toBe('Match each word to its meaning.');
    expect(h.button('Check').disabled).toBe(true);
  });

  test('with a failing store the dialog still opens and the status line says so', async () => {
    const io = newIO('quota');
    await h.mount(io);
    await h.goTo('fx-check-choice');
    await h.click(optionButton('Walk the whole row'));
    await h.click(h.button('Check'));
    expect(h.dialog()!.querySelector('h2')!.textContent).toBe('Not quite.');
    expect(h.status()).toBe("Progress couldn't be saved on this device.");
  });
});
