import type { Mock } from '@/content/schema';
import type { MockRun } from '@/store/views/mocks';
import { checkExercise, emptyAnswer, fillOf, restoreAnswer, revealAnswer } from '../exercises/logic';
import type { Verdict } from '../exercises/types';
import { MODES, type MockMode } from './modes';

export type HintLevel = 0 | 1 | 2 | 3;
export type SelfScore = 1 | 2 | 3;

export interface StepState {
  answer: unknown;
  hintLevel: HintLevel;
  checked: Verdict | null;
  spentMs: number;
  selfScore: SelfScore | null;
}

/** `steps` runs parallel to `mock.steps`. */
export interface RunState {
  mockId: string;
  runId: string;
  mode: MockMode;
  index: number;
  phase: 'steps' | 'debrief';
  steps: StepState[];
}

export type RunAction =
  | { type: 'answer'; value: unknown }
  | { type: 'check' }
  | { type: 'hint'; level: 1 | 2 | 3 }
  | { type: 'goto'; index: number }
  | { type: 'next' }
  | { type: 'back' }
  | { type: 'finish' }
  | { type: 'reopen'; index: number }
  | { type: 'score'; index: number; score: SelfScore }
  | { type: 'tick'; ms: number };

const emptyStep = (mock: Mock, i: number): StepState => ({
  answer: emptyAnswer(mock.steps[i]!.exercise),
  hintLevel: 0,
  checked: null,
  spentMs: 0,
  selfScore: null,
});

export function startRun(mock: Mock, mode: MockMode, runId: string): RunState {
  return {
    mockId: mock.id,
    runId,
    mode,
    index: 0,
    phase: 'steps',
    steps: mock.steps.map((_, i) => emptyStep(mock, i)),
  };
}

/**
 * Rebuilds a run from its saved records. Content may have changed since: records for removed steps are
 * ignored, an answer saved under another exercise type is dropped, and unknown options are dropped.
 */
export function restoreRun(mock: Mock, run: MockRun): RunState {
  const steps = mock.steps.map((step, i): StepState => {
    const rec = run.steps[step.id];
    if (!rec || rec.exercise !== step.exercise.type) return emptyStep(mock, i);
    return {
      answer: rec.hintLevel === 3 ? revealAnswer(step.exercise) : restoreAnswer(step.exercise, rec.answer),
      hintLevel: rec.hintLevel,
      checked: rec.checked,
      spentMs: rec.spentMs,
      selfScore: rec.selfScore,
    };
  });
  let index = mock.steps.findIndex((s) => s.id === run.current);
  if (index < 0) {
    index = steps.findIndex((s, i) => fillOf(mock.steps[i]!.exercise, s.answer) === 'empty');
    if (index < 0) index = Math.max(0, mock.steps.length - 1);
  }
  return { mockId: mock.id, runId: run.runId, mode: run.mode, index, phase: run.phase, steps };
}

/** Checked, answer shown (hint level 3), or in the debrief. */
export function isLocked(state: RunState, index: number): boolean {
  if (state.phase === 'debrief') return true;
  const step = state.steps[index];
  return !step || step.checked !== null || step.hintLevel === 3;
}

const withStep = (state: RunState, i: number, patch: Partial<StepState>): RunState => ({
  ...state,
  steps: state.steps.map((s, j) => (j === i ? { ...s, ...patch } : s)),
});

const clampIndex = (mock: Mock, i: number): number =>
  Math.min(Math.max(0, Math.trunc(Number.isFinite(i) ? i : 0)), mock.steps.length - 1);

/** Returns the same object when nothing changes. */
export function applyAction(mock: Mock, state: RunState, action: RunAction): RunState {
  const step = mock.steps[state.index];
  const cur = state.steps[state.index];
  const inSteps = state.phase === 'steps';
  switch (action.type) {
    case 'answer':
      if (!step || !cur || isLocked(state, state.index)) return state;
      return withStep(state, state.index, { answer: action.value });
    case 'check': {
      if (!step || !cur || !MODES[state.mode].check || isLocked(state, state.index)) return state;
      if (fillOf(step.exercise, cur.answer) !== 'complete') return state;
      return withStep(state, state.index, { checked: checkExercise(step.exercise, cur.answer).verdict });
    }
    case 'hint': {
      if (!step || !cur || !MODES[state.mode].hints || isLocked(state, state.index)) return state;
      if (action.level !== cur.hintLevel + 1) return state;
      return withStep(state, state.index, {
        hintLevel: action.level,
        ...(action.level === 3 ? { answer: revealAnswer(step.exercise) } : {}),
      });
    }
    case 'goto': {
      if (!inSteps) return state;
      const index = clampIndex(mock, action.index);
      return index === state.index ? state : { ...state, index };
    }
    case 'next': {
      if (!inSteps || state.index >= mock.steps.length - 1) return state;
      return { ...state, index: state.index + 1 };
    }
    case 'back': {
      if (!inSteps || state.index <= 0) return state;
      return { ...state, index: state.index - 1 };
    }
    case 'finish':
      return inSteps ? { ...state, phase: 'debrief' } : state;
    case 'reopen':
      return inSteps ? state : { ...state, phase: 'steps', index: clampIndex(mock, action.index) };
    case 'score': {
      const target = state.steps[action.index];
      if (inSteps || !target || target.selfScore === action.score) return state;
      return withStep(state, action.index, { selfScore: action.score });
    }
    case 'tick': {
      if (!inSteps || !cur || !(action.ms > 0) || !Number.isFinite(action.ms)) return state;
      return withStep(state, state.index, { spentMs: cur.spentMs + action.ms });
    }
  }
}

/** Step indexes whose records to append after `action` took `prev` to `next`. */
export function savesFor(prev: RunState, next: RunState, action: RunAction): number[] {
  if (next === prev) return [];
  switch (action.type) {
    case 'check':
    case 'hint':
    case 'next':
    case 'back':
    case 'goto':
    case 'finish':
    case 'reopen':
      return [prev.index];
    case 'score':
      return [action.index];
    case 'answer':
    case 'tick':
      return [];
  }
}
