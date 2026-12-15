import type { CheckStep, Question, Step, StepKind } from '@/content/schema';
import type { ViewResult } from '@/store';

type LessonRun = ViewResult<'lessonRuns'>['runs'][string];
export type CheckResult = LessonRun['checks'][string];
export type PuzzleResult = LessonRun['puzzles'][string];
export type ProbeRating = LessonRun['probes'][string];
export type RunResults = Omit<LessonRun, 'done'>;

export const EMPTY_RESULTS: RunResults = { checks: {}, agains: {}, puzzles: {}, probes: {} };

export type PlayerStep =
  | { key: string; kind: Exclude<StepKind, 'check'>; step: Exclude<Step, CheckStep> }
  | { key: string; kind: 'check'; step: CheckStep }
  | { key: `${string}:again`; kind: 'again'; step: CheckStep; question: Question };

export function againKey(checkId: string): `${string}:again` {
  return `${checkId}:again`;
}

const has = (rec: Record<string, unknown>, key: string): boolean => Object.hasOwn(rec, key);

/** The content steps in order, then one Again step per missed check (in step order). */
export function buildSteps(steps: readonly Step[], results: RunResults): PlayerStep[] {
  const out: PlayerStep[] = steps.map((step) =>
    step.kind === 'check'
      ? { key: step.id, kind: 'check', step }
      : ({ key: step.id, kind: step.kind, step } as PlayerStep),
  );
  for (const step of steps) {
    if (step.kind !== 'check' || !has(results.checks, step.id)) continue;
    if (results.checks[step.id]!.correct) continue;
    out.push({ key: againKey(step.id), kind: 'again', step, question: step.again });
  }
  return out;
}

/** Where to resume: the last step if it still exists, else the first step not seen yet. */
export function startIndex(
  steps: readonly PlayerStep[],
  at: { lastStepId: string | null; stepsSeen: readonly string[] },
): number {
  if (at.lastStepId === null) return 0;
  const found = steps.findIndex((s) => s.key === at.lastStepId);
  if (found >= 0) return found;
  const seen = new Set(at.stepsSeen);
  const unseen = steps.findIndex((s) => !seen.has(s.key));
  if (unseen >= 0) return unseen;
  return Math.max(0, steps.length - 1);
}

export interface GateContext {
  canCheck: boolean;
  probeRevealed: boolean;
  seeDone: boolean;
}
export type Gate = 'open' | 'answer' | 'frames' | 'reveal';

export function stepGate(ps: PlayerStep, results: RunResults, ctx: GateContext): Gate {
  switch (ps.kind) {
    case 'check':
      return has(results.checks, ps.step.id) ? 'open' : 'answer';
    case 'again':
      return has(results.agains, ps.step.id) ? 'open' : 'answer';
    case 'build':
      return has(results.puzzles, ps.step.id) && results.puzzles[ps.step.id]!.solved ? 'open' : 'answer';
    case 'see':
      return ctx.seeDone ? 'open' : 'frames';
    case 'probe':
      return ctx.probeRevealed ? 'open' : 'reveal';
    default:
      return 'open';
  }
}

export function primaryAction(
  ps: PlayerStep,
  results: RunResults,
  ctx: GateContext & { isLast: boolean },
): { kind: 'check' | 'continue' | 'finish'; enabled: boolean } {
  const gate = stepGate(ps, results, ctx);
  if (gate === 'answer') return { kind: 'check', enabled: ctx.canCheck };
  return {
    kind: ctx.isLast ? 'finish' : 'continue',
    enabled: gate !== 'frames' && gate !== 'reveal',
  };
}

export function showSkip(ps: PlayerStep, results: RunResults): boolean {
  return (ps.kind === 'check' || ps.kind === 'again' || ps.kind === 'build') &&
    stepGate(ps, results, { canCheck: false, probeRevealed: false, seeDone: false }) === 'answer';
}

/** Per key, the local entry wins; otherwise the view's entry. */
export function mergeResults(fromView: RunResults, local: RunResults): RunResults {
  return {
    checks: { ...fromView.checks, ...local.checks },
    agains: { ...fromView.agains, ...local.agains },
    puzzles: { ...fromView.puzzles, ...local.puzzles },
    probes: { ...fromView.probes, ...local.probes },
  };
}
