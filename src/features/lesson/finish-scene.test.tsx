import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { FinishContentProvider, FinishScene, finishTimeline } from './finish-scene';
import { LessonIOProvider } from './io';
import { createMemoryIO } from './memory-io';
import { FIXTURE_PATH_CONTENT } from './testing/fixture-content';
import { FIXTURE_LESSON_CATALOG } from './testing/fixture-lesson';
import { motion } from '@/ui';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;
beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.useRealTimers();
});

const mount = async (lessonId: string, opts: { practice?: boolean; unitId?: string; onPlan?: (ms: number) => void } = {}) => {
  const io = createMemoryIO({ catalog: FIXTURE_LESSON_CATALOG });
  act(() =>
    root.render(
      <LessonIOProvider io={io}>
        <FinishContentProvider content={FIXTURE_PATH_CONTENT}>
          <FinishScene courseId="fx-course" unitId={opts.unitId ?? 'fx-unit'} lessonId={lessonId} practice={opts.practice ?? false} onPlan={opts.onPlan} />
        </FinishContentProvider>
      </LessonIOProvider>,
    ),
  );
  await act(async () => {
    await Promise.resolve();
  });
};
const svg = () => container.querySelector('svg[role="img"]');
const swek = () => container.querySelector('svg [data-actor="swek"]');

describe('FinishScene', () => {
  test('draws the unit island with a label, and Swek lands on the new building', async () => {
    vi.useFakeTimers();
    const plans: number[] = [];
    await mount('fx-lesson', { onPlan: (ms) => plans.push(ms) });
    expect(svg()!.getAttribute('aria-label')).toBe('Fixture unit island with the new building');
    expect(swek()).toBeNull();
    expect(plans).toHaveLength(1);
    expect(plans[0]).toBeGreaterThan(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(plans[0]!);
    });
    expect(swek()).not.toBeNull();
  });

  test('Practice shows the island with Swek already on the building and no wait', async () => {
    await mount('fx-lesson', { practice: true, onPlan: (ms) => expect(ms).toBe(0) });
    expect(svg()).not.toBeNull();
    expect(swek()).not.toBeNull();
  });

  test('a lesson or unit missing from the catalog renders the reserved empty box and does not throw', async () => {
    const plans: number[] = [];
    await mount('nope', { onPlan: (ms) => plans.push(ms) });
    expect(svg()).toBeNull();
    expect(container.querySelector('[data-seam="finish-scene"]')).not.toBeNull();
    expect(plans).toEqual([0]);
    await mount('fx-lesson', { unitId: 'nope', onPlan: (ms) => plans.push(ms) });
    expect(container.querySelector('[data-seam="finish-scene"]')).not.toBeNull();
  });
});

describe('finishTimeline', () => {
  test('rise, then Swek on the arrival of the spring, then the text on the impact', () => {
    const t = finishTimeline(3, false, false);
    expect(t.swekAt).toBe(2 * 150 + 0.5 * motion.duration.slow);
    expect(t.impact).toBe(t.swekAt + 0.55 * motion.duration.base);
  });
  test('reduced motion: floors fade together, Swek at quick, text after', () => {
    expect(finishTimeline(3, true, false)).toEqual({ swekAt: motion.duration.quick, impact: 2 * motion.duration.quick });
  });
  test('Practice has no wait', () => {
    expect(finishTimeline(3, false, true)).toEqual({ swekAt: 0, impact: 0 });
  });
});
