// Steps of a lesson: loaded lazily, used for "step N of M" and the step progress.
// Pure: no DOM, no React, no store runtime (type imports only).
import type { BuiltLesson, ContentApi } from '@/content/types';

/** 1-based place of a step among a lesson's steps. */
export interface StepPosition {
  n: number;
  of: number;
}

export type StepKindName = BuiltLesson['steps'][number]['kind'];
export interface LessonStep {
  id: string;
  kind: StepKindName;
}
export type StepsLookup = (lessonId: string) => Promise<readonly LessonStep[]>;

export const STEP_LABELS = {
  hook: 'Hook',
  explain: 'Explain',
  see: 'See it',
  check: 'Check',
  build: 'Build',
  example: 'Worked example',
  probe: 'Probe',
  rule: 'Rule of thumb',
  workshop: 'Workshop',
} satisfies Record<StepKindName, string>;

export function contentSteps(content: Pick<ContentApi, 'loadLesson'>): StepsLookup {
  return async (lessonId) => {
    const lesson = await content.loadLesson(lessonId);
    return lesson.steps.map((s) => ({ id: s.id, kind: s.kind }));
  };
}

/** Null when the steps are unknown or `lastStepId` isn't one of them (content changed, an Again step). */
export function stepPosition(steps: readonly LessonStep[] | null, lastStepId: string | null): StepPosition | null {
  if (!steps || lastStepId === null) return null;
  const i = steps.findIndex((s) => s.id === lastStepId);
  return i < 0 ? null : { n: i + 1, of: steps.length };
}

export function stepBars(
  steps: readonly LessonStep[],
  position: StepPosition,
): { id: string; label: string; state: 'done' | 'now' | 'todo' }[] {
  return steps.map((s, i) => ({
    id: s.id,
    label: STEP_LABELS[s.kind],
    state: i + 1 < position.n ? 'done' : i + 1 === position.n ? 'now' : 'todo',
  }));
}
