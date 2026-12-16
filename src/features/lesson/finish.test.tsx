import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { FinishScreen } from './finish';
import { FinishContentProvider } from './finish-scene';
import { LessonIOProvider } from './io';
import { FIXTURE_PATH_CONTENT } from './testing/fixture-content';
import { FIXTURE_LESSON, FIXTURE_UNIT } from './testing/fixture-lesson';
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

  test('the finish screen shows the unit island with Swek on the new building', async () => {
    const io = newIO();
    await finishFirstRun(io);
    const art = h.container.querySelector('svg[role="img"]')!;
    expect(art.getAttribute('aria-label')).toBe('Fixture unit island with the new building');
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1500));
    });
    expect(art.querySelector('[data-actor="swek"]')).not.toBeNull();
  });

  test('Practice shows the island with Swek placed and nothing to rise', async () => {
    const div = document.createElement('div');
    document.body.append(div);
    const root = createRoot(div);
    const io = newIO();
    act(() =>
      root.render(
        <LessonIOProvider io={io}>
          <FinishContentProvider content={FIXTURE_PATH_CONTENT}>
            <FinishScreen title="Fixture lesson" practice unit={FIXTURE_UNIT} built={1} total={2} rulesSaved={0} backHref="/path" courseId="fx-course" lessonId="fx-lesson" />
          </FinishContentProvider>
        </LessonIOProvider>,
      ),
    );
    await h.settle();
    const art = div.querySelector('svg[role="img"]')!;
    expect(art.getAttribute('aria-label')).toBe('Fixture unit island');
    expect(art.querySelector('[data-actor="swek"]')).not.toBeNull();
    act(() => root.unmount());
    div.remove();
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
