// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { BuiltLesson } from '@/content/types';
import { STEP_LABELS, contentSteps, stepBars, stepPosition } from './steps';
import type { LessonStep, StepKindName } from './steps';

const KINDS: StepKindName[] = ['hook', 'explain', 'see', 'check', 'build', 'example', 'probe', 'rule', 'workshop'];
const nine: LessonStep[] = KINDS.map((kind, i) => ({ id: `s${i + 1}`, kind }));

describe('contentSteps', () => {
  it('returns id and kind pairs only', async () => {
    const lesson = { id: 'l', steps: nine.map((s) => ({ ...s, body: 'x', extra: 1 })) } as unknown as BuiltLesson;
    const lookup = contentSteps({ loadLesson: () => Promise.resolve(lesson) });
    const steps = await lookup('l');
    expect(steps).toEqual(nine);
    expect(Object.keys(steps[0]!).sort()).toEqual(['id', 'kind']);
  });
  it('rejects when loadLesson rejects', async () => {
    const lookup = contentSteps({ loadLesson: () => Promise.reject(new Error('offline')) });
    await expect(lookup('l')).rejects.toThrow('offline');
  });
});

describe('stepPosition', () => {
  it('is 1-based', () => expect(stepPosition(nine, 's6')).toEqual({ n: 6, of: 9 }));
  it('is null for an unknown step, no steps, or no last step', () => {
    expect(stepPosition(nine, 'again-s4')).toBeNull();
    expect(stepPosition(null, 's1')).toBeNull();
    expect(stepPosition(nine, null)).toBeNull();
    expect(stepPosition([], 's1')).toBeNull();
  });
});

describe('stepBars', () => {
  it('marks done, now, and todo with labels', () => {
    const bars = stepBars(nine, { n: 6, of: 9 });
    expect(bars.map((b) => b.state)).toEqual([
      'done', 'done', 'done', 'done', 'done', 'now', 'todo', 'todo', 'todo',
    ]);
    expect(bars[0]).toEqual({ id: 's1', label: 'Hook', state: 'done' });
    expect(bars[2]!.label).toBe('See it');
    expect(bars[5]!.label).toBe('Worked example');
    expect(bars[7]!.label).toBe('Rule of thumb');
  });
});

describe('STEP_LABELS', () => {
  it('has a label for every step kind', () => {
    const labels = STEP_LABELS satisfies Record<StepKindName, string>;
    expect(Object.keys(labels).sort()).toEqual([...KINDS].sort());
    expect(labels.example).toBe('Worked example');
    expect(labels.hook).toBe('Hook');
  });
});
