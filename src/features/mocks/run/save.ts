import type { Mock } from '@/content/schema';
import type { NewEvent } from '@/store/events';
import type { RunState } from './model';

const MAX_SPENT_MS = 86_400_000;

/** JSON with sorted object keys, so equal records give equal strings. */
function stable(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  if (value && typeof value === 'object') {
    const obj = value as Record<string, unknown>;
    return `{${Object.keys(obj)
      .sort()
      .filter((k) => obj[k] !== undefined)
      .map((k) => `${JSON.stringify(k)}:${stable(obj[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

const spent = (ms: number): number => Math.min(MAX_SPENT_MS, Math.max(0, Math.round(ms)));

function stepAt(state: RunState, index: number) {
  const step = state.steps[index];
  if (!step) throw new Error(`no step at index ${index}`);
  return step;
}

/** The record to append for one step, carrying the run's current step and phase. */
export function eventFor(mock: Mock, state: RunState, index: number): NewEvent<'mock.step'> {
  const step = stepAt(state, index);
  const def = mock.steps[index];
  const current = mock.steps[state.index];
  if (!def || !current) throw new Error(`no mock step at index ${index}`);
  return {
    type: 'mock.step',
    payload: {
      mockId: state.mockId,
      runId: state.runId,
      step: def.id,
      answer: JSON.parse(JSON.stringify(step.answer ?? null)),
      mode: state.mode,
      exercise: def.exercise.type,
      hintLevel: step.hintLevel,
      checked: step.checked,
      spentMs: spent(step.spentMs),
      selfScore: step.selfScore,
      current: current.id,
      phase: state.phase,
    },
  };
}

/** Stable JSON of that step's record plus current and phase; equal keys mean nothing new to save. */
export function recordKey(state: RunState, index: number): string {
  const step = stepAt(state, index);
  return stable({
    answer: step.answer,
    hintLevel: step.hintLevel,
    checked: step.checked,
    spentMs: spent(step.spentMs),
    selfScore: step.selfScore,
    current: state.index,
    phase: state.phase,
  });
}

/** Throws unless every step has a self score. */
export function mockDoneEvent(mock: Mock, state: RunState): NewEvent<'mock.done'> {
  const selfScores: Record<string, number> = {};
  mock.steps.forEach((def, i) => {
    const score = state.steps[i]?.selfScore;
    if (score == null) throw new Error(`step "${def.id}" has no self score yet`);
    selfScores[def.id] = score;
  });
  return {
    type: 'mock.done',
    payload: { mockId: state.mockId, runId: state.runId, mode: state.mode, selfScores },
  };
}
