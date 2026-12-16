import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { LessonIOProvider } from './io';
import { createMemoryIO } from './memory-io';
import { LessonPlayer, hookKicker, stepLabel } from './player';
import { FIXTURE_FIGURES } from './testing/fixture-figures';
import { FIXTURE_LESSON, FIXTURE_LESSON_CATALOG, FIXTURE_UNIT } from './testing/fixture-lesson';
import type { StoreErrorCode } from '@/store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;
beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

type IO = ReturnType<typeof createMemoryIO>;
const newIO = (fail?: StoreErrorCode): IO => createMemoryIO({ catalog: FIXTURE_LESSON_CATALOG, fail });

async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}
async function settleFake() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

function view(io: IO) {
  return (
    <LessonIOProvider io={io}>
      <LessonPlayer lesson={FIXTURE_LESSON} figures={FIXTURE_FIGURES} unit={FIXTURE_UNIT} backHref="/path" onExit={() => {}} />
    </LessonIOProvider>
  );
}
async function mount(io: IO) {
  act(() => root.render(view(io)));
  await settle();
}
async function remount(io: IO) {
  act(() => root.unmount());
  root = createRoot(container);
  await mount(io);
}

const steps = (io: IO) =>
  io
    .events()
    .filter((e) => e.type === 'lesson.step')
    .map((e) => (e.payload as { stepId: string }).stepId);
const button = (name: string | RegExp) =>
  [...container.querySelectorAll('button')].find((b) =>
    typeof name === 'string' ? (b.getAttribute('aria-label') ?? b.textContent) === name : name.test(b.getAttribute('aria-label') ?? b.textContent ?? ''),
  ) as HTMLButtonElement;
async function click(el: Element) {
  await act(async () => {
    (el as HTMLElement).click();
    await Promise.resolve();
  });
  await settle();
}
const status = () => container.querySelector('footer [aria-live="polite"]')!.textContent;
const h1 = () => container.querySelector('h1')!;

describe('helpers', () => {
  test('hookKicker and stepLabel', () => {
    expect(hookKicker(FIXTURE_UNIT, 'fx-lesson')).toBe('Fixture unit · Lesson 1 of 2');
    expect(stepLabel('example')).toBe('Worked example');
    expect(stepLabel('again')).toBe('Again');
  });
});

describe('LessonPlayer', () => {
  test('the first render logs the step and focuses the h1', async () => {
    const io = newIO();
    await mount(io);
    expect(io.events().filter((e) => e.type === 'lesson.step').map((e) => e.payload)).toEqual([
      { lesson: 'fx-lesson', stepId: 'fx-hook', stepKind: 'hook' },
    ]);
    expect(h1().textContent).toBe('Fixture lesson');
    expect(document.activeElement).toBe(h1());
    expect(container.textContent).toContain('Fixture unit · Lesson 1 of 2');
  });

  test('is busy and shows no step before the store is ready', () => {
    const io = newIO();
    act(() => root.render(view(io)));
    expect(container.querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(container.querySelector('h1')).toBeNull();
  });

  test('Continue and Back move and log each step', async () => {
    const io = newIO();
    await mount(io);
    await click(button('Continue'));
    expect(steps(io)).toEqual(['fx-hook', 'fx-explain']);
    expect(h1().textContent).toBe('Why the name helps');
    await click(button('Back'));
    expect(steps(io)).toEqual(['fx-hook', 'fx-explain', 'fx-hook']);
  });

  test('the step bar has one segment per step and a click jumps', async () => {
    const io = newIO();
    await mount(io);
    const bar = container.querySelector('ol[aria-label="Lesson progress"]')!;
    expect(bar.querySelectorAll('li')).toHaveLength(FIXTURE_LESSON.steps.length);
    await click(bar.querySelectorAll('li button')[3]!);
    expect(steps(io).at(-1)).toBe('fx-check-choice');
  });

  test('a remount opens on the last step it was on', async () => {
    const io = newIO();
    await mount(io);
    await click(button('Continue'));
    await remount(io);
    expect(h1().textContent).toBe('Why the name helps');
  });

  test('See it gates Continue until the last frame, and a remount keeps the frame', async () => {
    const io = newIO();
    await mount(io);
    await click(container.querySelectorAll('ol li button')[2]!);
    expect(h1().textContent).toBe('Watch the pegs fill');
    expect(button('Continue').disabled).toBe(true);
    expect(status()).toBe('Step through to the end to continue.');
    expect(container.querySelector('[data-n="1"]')).not.toBeNull();
    await click(button('Next frame'));
    expect(container.querySelector('[data-n="2"]')).not.toBeNull();
    expect(container.textContent).toContain('A second coat shares it.');
    expect(button('Continue').disabled).toBe(true);
    await remount(io);
    expect(container.querySelector('[data-n="2"]')).not.toBeNull();
    await click(button('Next frame'));
    expect(button('Next frame').disabled).toBe(true);
    expect(button('Continue').disabled).toBe(false);
    expect(status()).toBe('');
  });

  test('the rule step saves once per mount and shows the common questions', async () => {
    const io = newIO();
    await mount(io);
    const idx = FIXTURE_LESSON.steps.findIndex((s) => s.kind === 'rule');
    await click(container.querySelectorAll('ol li button')[idx]!);
    expect(io.events().filter((e) => e.type === 'heuristic.saved')).toHaveLength(1);
    expect(container.querySelectorAll('details')).toHaveLength(2);
    expect(h1().textContent).toBe('A name turns a search into one step.');
    expect(container.textContent).toContain('Saved to your cheat sheet');
    expect(container.querySelector('a[href="/cheat-sheet"]')).not.toBeNull();
    await click(button('Back'));
    await click(button('Continue'));
    expect(io.events().filter((e) => e.type === 'heuristic.saved')).toHaveLength(1);
  });

  test('entering the rule step in two mounts saves the rule once', async () => {
    const io = newIO();
    await mount(io);
    const idx = FIXTURE_LESSON.steps.findIndex((s) => s.kind === 'rule');
    await click(container.querySelectorAll('ol li button')[idx]!);
    await remount(io);
    expect(h1().textContent).toBe('A name turns a search into one step.');
    await settle();
    expect(io.events().filter((e) => e.type === 'heuristic.saved')).toHaveLength(1);
  });

  test('a rule is still saved when the learner leaves before the cheat sheet view has loaded', async () => {
    const base = newIO();
    const io: IO = { ...base, useView: ((name: string) => (name === 'cheatSheet' ? undefined : base.useView(name as 'lessons'))) as IO['useView'] };
    await mount(io);
    const idx = FIXTURE_LESSON.steps.findIndex((s) => s.kind === 'rule');
    await click(container.querySelectorAll('ol li button')[idx]!);
    expect(base.events().filter((e) => e.type === 'heuristic.saved')).toHaveLength(0);
    await click(button('Back'));
    await settle();
    expect(base.events().filter((e) => e.type === 'heuristic.saved')).toHaveLength(1);
  });

  test('the workshop step shows the placeholder', async () => {
    const io = newIO();
    await mount(io);
    await click(container.querySelectorAll('ol li button')[FIXTURE_LESSON.steps.length - 1]!);
    expect(container.textContent).toContain("This tool opens here once it's built.");
    expect(button('Finish lesson')).toBeDefined();
  });

  test('Skip on an unanswered check moves on without a lesson.check', async () => {
    const io = newIO();
    await mount(io);
    await click(container.querySelectorAll('ol li button')[3]!);
    await click(button('Skip for now'));
    expect(steps(io).at(-1)).toBe('fx-check-tf');
    expect(io.events().some((e) => e.type === 'lesson.check')).toBe(false);
  });

  test('a failed save keeps the lesson moving and shows the status line', async () => {
    const io = newIO('quota');
    await mount(io);
    await click(button('Continue'));
    expect(h1().textContent).toBe('Why the name helps');
    expect(status()).toBe("Progress couldn't be saved on this device.");
  });

  test('exit flushes the draft and calls onExit', async () => {
    const io = newIO();
    const onExit = vi.fn();
    act(() =>
      root.render(
        <LessonIOProvider io={io}>
          <LessonPlayer lesson={FIXTURE_LESSON} figures={FIXTURE_FIGURES} unit={FIXTURE_UNIT} backHref="/path" onExit={onExit} />
        </LessonIOProvider>,
      ),
    );
    await settle();
    await click(button('Exit lesson (progress is saved)'));
    expect(onExit).toHaveBeenCalledTimes(1);
  });

  test('active time: 61 visible seconds append one active event of 60', async () => {
    vi.useFakeTimers();
    const io = newIO();
    act(() => root.render(view(io)));
    await settleFake();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(61000);
    });
    const active = io.events().filter((e) => e.type === 'active');
    expect(active).toHaveLength(1);
    expect(active[0]!.payload).toMatchObject({ where: 'lesson', itemId: 'fx-lesson', seconds: 60 });
  });
});
