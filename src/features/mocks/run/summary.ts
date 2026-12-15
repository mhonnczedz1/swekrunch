import type { Mock } from '@/content/schema';
import { checkExercise, fillOf } from '../exercises/logic';
import type { ExerciseResult, Verdict } from '../exercises/types';
import type { RunState, SelfScore } from './model';

export type StepOutcome = Verdict | 'skipped' | 'revealed';

export interface StepSummary {
  index: number;
  stepId: string;
  title: string;
  outcome: StepOutcome;
  /** The checker's notes on what was entered; null when skipped or revealed. */
  result: ExerciseResult | null;
  spentMs: number;
  budgetMs: number;
  selfScore: SelfScore | null;
}

export interface RunSummary {
  steps: StepSummary[];
  /** Steps that aren't `right`, in step order. */
  misses: StepSummary[];
  totalSpentMs: number;
  totalBudgetMs: number;
  allScored: boolean;
}

export function summarizeRun(mock: Mock, state: RunState): RunSummary {
  const steps = mock.steps.map((def, index): StepSummary => {
    const s = state.steps[index]!;
    let outcome: StepOutcome;
    let result: ExerciseResult | null = null;
    if (s.hintLevel === 3) {
      outcome = 'revealed';
    } else if (fillOf(def.exercise, s.answer) === 'empty') {
      outcome = 'skipped';
    } else {
      result = checkExercise(def.exercise, s.answer);
      outcome = s.checked ?? result.verdict;
    }
    return {
      index,
      stepId: def.id,
      title: def.title,
      outcome,
      result,
      spentMs: s.spentMs,
      budgetMs: def.minutes * 60_000,
      selfScore: s.selfScore,
    };
  });
  return {
    steps,
    misses: steps.filter((s) => s.outcome !== 'right'),
    totalSpentMs: steps.reduce((sum, s) => sum + s.spentMs, 0),
    totalBudgetMs: steps.reduce((sum, s) => sum + s.budgetMs, 0),
    allScored: steps.every((s) => s.selfScore !== null),
  };
}
