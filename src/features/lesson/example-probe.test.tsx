import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { LessonIOProvider } from './io';
import { createMemoryIO } from './memory-io';
import { LessonPlayer } from './player';
import { FIXTURE_FIGURES } from './testing/fixture-figures';
import { FIXTURE_LESSON, FIXTURE_LESSON_CATALOG, FIXTURE_UNIT } from './testing/fixture-lesson';
import type { BuiltLesson } from '@/content/types';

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
});

type IO = ReturnType<typeof createMemoryIO>;
const newIO = (): IO => createMemoryIO({ catalog: FIXTURE_LESSON_CATALOG });

async function settle() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}
function view(io: IO, lesson: BuiltLesson) {
  return (
    <LessonIOProvider io={io}>
      <LessonPlayer lesson={lesson} figures={FIXTURE_FIGURES} unit={FIXTURE_UNIT} backHref="/path" onExit={() => {}} />
    </LessonIOProvider>
  );
}
async function mount(io: IO, lesson: BuiltLesson = FIXTURE_LESSON) {
  act(() => root.render(view(io, lesson)));
  await settle();
}
async function remount(io: IO, lesson: BuiltLesson = FIXTURE_LESSON) {
  act(() => root.unmount());
  root = createRoot(container);
  await mount(io, lesson);
}
const button = (name: string) =>
  [...container.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').replace(/^✓/, '') === name) as HTMLButtonElement;
const tab = (name: string) => [...container.querySelectorAll('[role="tab"]')].find((t) => t.textContent === name) as HTMLElement;
async function click(el: Element) {
  await act(async () => {
    (el as HTMLElement).click();
    await Promise.resolve();
  });
  await settle();
}
async function goTo(id: string) {
  const at = FIXTURE_LESSON.steps.findIndex((s) => s.id === id);
  await click(container.querySelectorAll('ol li button')[at]!);
}
const status = () => container.querySelector('footer [aria-live="polite"]')!.textContent;
const h1 = () => container.querySelector('h1')!;
const events = (io: IO, type: string) => io.events().filter((e) => e.type === type).map((e) => e.payload);

describe('Worked example', () => {
  test('Pseudo is selected with keywords marked, and choosing Go saves the preference and shows Go', async () => {
    const io = newIO();
    await mount(io);
    await goTo('fx-example');
    expect(h1().textContent).toBe('Hanging a coat');
    expect(container.textContent).toContain('Worked example');
    expect(container.querySelector('[role="tablist"]')!.getAttribute('aria-label')).toBe('Example language');
    expect(tab('Pseudo').getAttribute('aria-selected')).toBe('true');
    const kws = [...container.querySelectorAll('pre code span[data-kw]')].map((s) => s.textContent);
    expect(kws).toContain('for each');
    await click(tab('Go'));
    expect(events(io, 'pref.example_lang')).toEqual([{ lang: 'go' }]);
    expect(container.querySelector('pre code')!.textContent).toBe(FIXTURE_LESSON.exampleCode!.go);
    expect(container.querySelector('pre code span[data-kw]')).toBeNull();
    await remount(io);
    await goTo('fx-example');
    expect(tab('Go').getAttribute('aria-selected')).toBe('true');
    expect(container.querySelector('pre code')!.textContent).toBe(FIXTURE_LESSON.exampleCode!.go);
  });

  test('a lesson without example code shows only the Pseudo tab', async () => {
    const io = newIO();
    await mount(io, { ...FIXTURE_LESSON, exampleCode: null });
    await goTo('fx-example');
    expect(container.querySelectorAll('[role="tab"]')).toHaveLength(1);
    expect(tab('Pseudo')).toBeDefined();
  });
});

describe('Probe', () => {
  test('Continue waits for the reveal, then the rating is latest-wins and a remount keeps it revealed', async () => {
    const io = newIO();
    await mount(io);
    await goTo('fx-probe');
    expect(h1().textContent).toBe('"What happens when two names land on one peg?"');
    expect(container.textContent).toContain('The interviewer asks');
    expect(button('Continue').disabled).toBe(true);
    expect(container.textContent).not.toContain('A strong answer covers');
    await click(button('Reveal a strong answer'));
    expect(button('Continue').disabled).toBe(false);
    expect(container.textContent).toContain('A strong answer covers');
    expect(container.textContent).toContain('Name the clash');
    expect(container.textContent).toContain('How did you do?');
    await click(button('Partly'));
    expect(events(io, 'lesson.probe')).toEqual([{ lesson: 'fx-lesson', probeId: 'fx-probe', rating: 'partly' }]);
    expect(button('Partly').getAttribute('aria-pressed')).toBe('true');
    expect(button('Nailed it').getAttribute('aria-pressed')).toBe('false');
    expect(status()).toBe('Noted. This probe comes back in your next review.');
    await click(button('Nailed it'));
    expect(events(io, 'lesson.probe')).toHaveLength(2);
    expect(events(io, 'lesson.probe')[1]).toEqual({ lesson: 'fx-lesson', probeId: 'fx-probe', rating: 'nailed' });
    expect(button('Nailed it').getAttribute('aria-pressed')).toBe('true');
    expect(status()).toBe('Nice. This one stays out of your next review.');
    await remount(io);
    expect(container.textContent).toContain('A strong answer covers');
    expect(button('Continue').disabled).toBe(false);
    expect(button('Nailed it').getAttribute('aria-pressed')).toBe('true');
  });
});
