import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { vi } from 'vitest';
import { FinishContentProvider } from '../finish-scene';
import { LessonIOProvider } from '../io';
import { createMemoryIO } from '../memory-io';
import { LessonPlayer } from '../player';
import { FIXTURE_PATH_CONTENT } from '../testing/fixture-content';
import { FIXTURE_FIGURES } from '../testing/fixture-figures';
import { FIXTURE_LESSON, FIXTURE_LESSON_CATALOG, FIXTURE_UNIT } from '../testing/fixture-lesson';
import type { StoreErrorCode } from '@/store';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export type IO = ReturnType<typeof createMemoryIO>;
export const newIO = (fail?: StoreErrorCode): IO => createMemoryIO({ catalog: FIXTURE_LESSON_CATALOG, fail });

/** Mounts the fixture lesson in a fresh container. Tests call `h.unmount()` in afterEach. */
export function createHarness() {
  const container = document.createElement('div');
  document.body.append(container);
  let root: Root = createRoot(container);
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;

  const settle = () =>
    act(async () => {
      await new Promise((r) => setTimeout(r, 0));
    });
  const view = (io: IO) => (
    <LessonIOProvider io={io}>
      <FinishContentProvider content={FIXTURE_PATH_CONTENT}>
        <LessonPlayer lesson={FIXTURE_LESSON} figures={FIXTURE_FIGURES} unit={FIXTURE_UNIT} backHref="/path" onExit={() => {}} />
      </FinishContentProvider>
    </LessonIOProvider>
  );
  const h = {
    container,
    async mount(io: IO) {
      act(() => root.render(view(io)));
      await settle();
    },
    async remount(io: IO) {
      act(() => root.unmount());
      root = createRoot(container);
      await h.mount(io);
    },
    unmount() {
      act(() => root.unmount());
      container.remove();
    },
    settle,
    button(name: string | RegExp) {
      return [...document.querySelectorAll('button')].find((b) =>
        typeof name === 'string' ? (b.getAttribute('aria-label') ?? b.textContent) === name : name.test(b.getAttribute('aria-label') ?? b.textContent ?? ''),
      ) as HTMLButtonElement;
    },
    /** A footer button, never the one inside a dialog. */
    footerButton(name: string) {
      return [...container.querySelectorAll('footer button')].find((b) => b.textContent === name) as HTMLButtonElement;
    },
    async click(el: Element) {
      await act(async () => {
        (el as HTMLElement).click();
        await Promise.resolve();
      });
      await settle();
    },
    async goTo(stepId: string) {
      const i = FIXTURE_LESSON.steps.findIndex((s) => s.id === stepId);
      await h.click(container.querySelectorAll('ol li button')[i]!);
    },
    h1: () => container.querySelector('h1')!.textContent,
    status: () => container.querySelector('footer [aria-live="polite"]')!.textContent,
    segments: () => container.querySelectorAll('ol li').length,
    dialog: () => document.querySelector('dialog'),
    events(io: IO, type: string) {
      return io.events().filter((e) => e.type === type).map((e) => e.payload as Record<string, unknown>);
    },
  };
  return h;
}
