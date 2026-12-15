import { act } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { FIXTURE_LESSON } from './testing/fixture-lesson';
import { createHarness, newIO } from './steps/test-harness';
import type { IO } from './steps/test-harness';

let h: ReturnType<typeof createHarness>;
beforeEach(() => {
  h = createHarness();
});
afterEach(() => h.unmount());

const optionButton = (text: string) => [...h.container.querySelectorAll('button')].find((b) => b.textContent === text)!;
const lastSegment = () => {
  const all = h.container.querySelectorAll('ol li button');
  return all[all.length - 1]!;
};
const done = (io: IO) => h.events(io, 'lesson.done');

async function finishFirstRun(io: IO) {
  await h.mount(io);
  await h.goTo('fx-rule');
  await h.click(lastSegment());
  await h.click(h.footerButton('Finish lesson'));
}

describe('Finish screen', () => {
  test('finishing appends one lesson.done even on a double click, and shows the screen', async () => {
    const io = newIO();
    await h.mount(io);
    await h.goTo('fx-rule');
    await h.click(lastSegment());
    const finish = h.footerButton('Finish lesson');
    await act(async () => {
      finish.click();
      finish.click();
    });
    await h.settle();
    expect(done(io)).toEqual([{ lesson: 'fx-lesson' }]);
    expect(h.container.querySelector('[data-kicker]')!.textContent).toBe('Lesson built');
    expect(h.h1()).toBe('Fixture lesson');
    expect(h.container.textContent).toContain('Floor 1 is up. Your first review comes back tomorrow.');
    expect(h.container.textContent).toContain('1 rule saved to your cheat sheet · Fixture unit: 1 of 2 built');
    expect(h.container.querySelector('a[href="/path"]')!.textContent).toBe('Back to path');
    expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
    expect(document.activeElement).toBe(h.container.querySelector('h1'));
    expect(h.container.querySelectorAll('ol li')).toHaveLength(FIXTURE_LESSON.steps.length);
    expect(h.container.querySelector('ol [aria-current]')).toBeNull();
  });

  test('the rules prefix is left out when no rule step was entered', async () => {
    const io = newIO();
    await h.mount(io);
    await h.click(lastSegment());
    await h.click(h.footerButton('Finish lesson'));
    expect(h.container.textContent).toContain('Fixture unit: 1 of 2 built');
    expect(h.container.textContent).not.toContain('saved to your cheat sheet');
  });

  test('a remount after finishing opens Practice at the hook with the first run cleared', async () => {
    const io = newIO();
    await finishFirstRun(io);
    await h.remount(io);
    expect(h.container.querySelector('h1')!.textContent).toBe('Fixture lesson');
    expect(h.events(io, 'lesson.step').at(-1)).toMatchObject({ stepId: 'fx-hook' });
    expect(h.segments()).toBe(FIXTURE_LESSON.steps.length);
  });

  test('Practice adds Again steps only for its own misses and never a second lesson.done', async () => {
    const io = newIO();
    await h.mount(io);
    await h.goTo('fx-check-tf');
    await h.click(optionButton('True')); // a first-run miss
    await h.click(h.footerButton('Check'));
    await h.click(h.footerButton('Continue'));
    await h.click(lastSegment());
    await h.click(h.footerButton('Skip for now'));
    expect(done(io)).toHaveLength(1);
    await h.remount(io);
    expect(h.segments()).toBe(FIXTURE_LESSON.steps.length);
    await h.goTo('fx-check-tf');
    await h.click(optionButton('True'));
    await h.click(h.footerButton('Check'));
    expect(h.segments()).toBe(FIXTURE_LESSON.steps.length + 1);
    await h.click(h.footerButton('Continue'));
    await h.click(lastSegment());
    await h.click(h.footerButton('Skip for now')); // the last step, so this finishes
    expect(done(io)).toHaveLength(1);
    expect(h.container.querySelector('[data-kicker]')!.textContent).toBe('Practice done');
    expect(h.container.textContent).toContain("Practice doesn't change your floors.");
    expect(h.container.textContent).not.toContain('Floor 1 is up');
  });
});
