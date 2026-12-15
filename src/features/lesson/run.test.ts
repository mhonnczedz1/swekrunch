// @vitest-environment node
import { describe, expect, test } from 'vitest';
import type { Step } from '@/content/schema';
import {
  EMPTY_RESULTS,
  againKey,
  buildSteps,
  mergeResults,
  primaryAction,
  showSkip,
  startIndex,
  stepGate,
} from './run';
import type { CheckResult, GateContext, PlayerStep, ProbeRating, PuzzleResult, RunResults } from './run';

// A small inline lesson that uses the fixture's step IDs, so this file doesn't wait for the fixture.
const AGAIN_TF = { question: 'Again: is it so?', format: 'truefalse', answer: true, why: 'Because.' };
const AGAIN_CHOICE = {
  question: 'Again: pick one',
  format: 'choice',
  options: [
    { id: 'a', text: 'A', why: 'wa' },
    { id: 'b', text: 'B', why: 'wb' },
    { id: 'c', text: 'C', why: 'wc' },
  ],
  answer: 'a',
};

const step = (id: string, kind: Step['kind'], extra: Record<string, unknown> = {}): Step =>
  ({ id, kind, ...extra }) as unknown as Step;

const STEPS: Step[] = [
  step('fx-hook', 'hook'),
  step('fx-explain', 'explain'),
  step('fx-see', 'see', { frames: [{ note: 'one', props: {} }, { note: 'two', props: {} }] }),
  step('fx-check-choice', 'check', { format: 'choice', again: AGAIN_CHOICE }),
  step('fx-check-tf', 'check', { format: 'truefalse', answer: true, again: AGAIN_TF }),
  step('fx-build', 'build'),
  step('fx-probe', 'probe'),
  step('fx-rule', 'rule'),
];

const wrong: CheckResult = { correct: false, response: 'b', hintsUsed: 0, revealed: false };
const right: CheckResult = { correct: true, response: 'a', hintsUsed: 0, revealed: false };
const revealed: CheckResult = { correct: false, response: null, hintsUsed: 2, revealed: true };
const solved: PuzzleResult = { solved: true, attempts: 1, hintsUsed: 0, revealed: false };
const unsolved: PuzzleResult = { solved: false, attempts: 1, hintsUsed: 0, revealed: false };

const results = (r: Partial<RunResults>): RunResults => ({ ...EMPTY_RESULTS, ...r });
const keys = (list: readonly PlayerStep[]) => list.map((s) => s.key);
const at = (list: readonly PlayerStep[], id: string): PlayerStep => {
  const found = list.find((s) => s.key === id);
  if (!found) throw new Error(`no step ${id}`);
  return found;
};
const ctx = (c: Partial<GateContext> = {}): GateContext => ({
  canCheck: false,
  probeRevealed: false,
  seeDone: false,
  ...c,
});

const PLAIN = buildSteps(STEPS, EMPTY_RESULTS);

describe('EMPTY_RESULTS and againKey', () => {
  test('EMPTY_RESULTS has four empty maps', () => {
    expect(EMPTY_RESULTS).toEqual({ checks: {}, agains: {}, puzzles: {}, probes: {} });
  });

  test('againKey adds the :again suffix', () => {
    expect(againKey('fx-check-tf')).toBe('fx-check-tf:again');
  });
});

describe('buildSteps', () => {
  test('with no results, keys equal the content step IDs in order', () => {
    expect(keys(PLAIN)).toEqual(STEPS.map((s) => s.id));
    expect(PLAIN.map((s) => s.kind)).toEqual(['hook', 'explain', 'see', 'check', 'check', 'build', 'probe', 'rule']);
  });

  test('a wrong check adds exactly one Again step, keyed <id>:again, last', () => {
    const list = buildSteps(STEPS, results({ checks: { 'fx-check-tf': wrong } }));
    expect(list).toHaveLength(STEPS.length + 1);
    const last = list[list.length - 1]!;
    expect(last.key).toBe('fx-check-tf:again');
    expect(last.kind).toBe('again');
    expect(keys(list).slice(0, STEPS.length)).toEqual(STEPS.map((s) => s.id));
  });

  test('an Again step carries its check and the check\'s again question', () => {
    const list = buildSteps(STEPS, results({ checks: { 'fx-check-tf': wrong } }));
    const again = list[list.length - 1]!;
    if (again.kind !== 'again') throw new Error('expected an again step');
    expect(again.step.id).toBe('fx-check-tf');
    expect(again.question).toEqual(AGAIN_TF);
  });

  test('two wrong checks add two Again steps in step order, not result order', () => {
    const list = buildSteps(STEPS, results({ checks: { 'fx-check-tf': wrong, 'fx-check-choice': wrong } }));
    expect(keys(list).slice(STEPS.length)).toEqual(['fx-check-choice:again', 'fx-check-tf:again']);
  });

  test('a right check adds none', () => {
    expect(keys(buildSteps(STEPS, results({ checks: { 'fx-check-tf': right } })))).toEqual(keys(PLAIN));
  });

  test('a revealed check adds an Again step like any miss', () => {
    const list = buildSteps(STEPS, results({ checks: { 'fx-check-choice': revealed } }));
    expect(list[list.length - 1]!.key).toBe('fx-check-choice:again');
  });

  test('a skipped check (no result) adds none', () => {
    expect(keys(buildSteps(STEPS, results({ puzzles: { 'fx-build': solved } })))).toEqual(keys(PLAIN));
  });

  test('a result for a check that is no longer in the content adds nothing', () => {
    expect(keys(buildSteps(STEPS, results({ checks: { 'gone-check': wrong } })))).toEqual(keys(PLAIN));
  });

  test('answering the Again step does not remove it, and adds no further step', () => {
    const list = buildSteps(
      STEPS,
      results({ checks: { 'fx-check-tf': wrong }, agains: { 'fx-check-tf': wrong } }),
    );
    expect(keys(list).filter((k) => k.endsWith(':again'))).toEqual(['fx-check-tf:again']);
    expect(list).toHaveLength(STEPS.length + 1);
  });

  test('does not change its inputs', () => {
    const r = results({ checks: { 'fx-check-tf': wrong } });
    const before = JSON.stringify(r);
    const stepsBefore = JSON.stringify(STEPS);
    buildSteps(STEPS, r);
    expect(JSON.stringify(r)).toBe(before);
    expect(JSON.stringify(STEPS)).toBe(stepsBefore);
  });
});

describe('startIndex', () => {
  const list = buildSteps(STEPS, results({ checks: { 'fx-check-tf': wrong } }));
  const seen = (...ids: string[]) => ({ lastStepId: null as string | null, stepsSeen: ids });

  test('a lastStepId in the list gives its index', () => {
    expect(startIndex(list, { lastStepId: 'fx-check-choice', stepsSeen: [] })).toBe(3);
  });

  test('an Again key gives its index', () => {
    expect(startIndex(list, { lastStepId: 'fx-check-tf:again', stepsSeen: [] })).toBe(STEPS.length);
  });

  test('a removed lastStepId goes to the first step not seen yet', () => {
    expect(startIndex(PLAIN, { lastStepId: 'gone-step', stepsSeen: ['fx-hook', 'fx-explain'] })).toBe(2);
  });

  test('when every step was seen, a removed lastStepId gives the last index', () => {
    expect(startIndex(PLAIN, { lastStepId: 'gone-step', stepsSeen: keys(PLAIN) })).toBe(PLAIN.length - 1);
  });

  test('null lastStepId gives 0, even with steps seen', () => {
    expect(startIndex(PLAIN, seen())).toBe(0);
    expect(startIndex(PLAIN, seen('fx-hook', 'fx-explain'))).toBe(0);
  });

  test('a removed lastStepId with nothing seen gives 0', () => {
    expect(startIndex(PLAIN, { lastStepId: 'gone-step', stepsSeen: [] })).toBe(0);
  });

  test('the first step not seen skips gaps, not just the prefix', () => {
    expect(startIndex(PLAIN, { lastStepId: 'gone-step', stepsSeen: ['fx-hook', 'fx-see'] })).toBe(1);
  });

  // Review Focus 1: content changed under a lesson in progress.
  test('the last step removed: resumes on the first step not seen, nothing throws', () => {
    const without = STEPS.filter((s) => s.id !== 'fx-rule');
    const shorter = buildSteps(without, EMPTY_RESULTS);
    const run = () =>
      startIndex(shorter, {
        lastStepId: 'fx-rule',
        stepsSeen: ['fx-hook', 'fx-explain', 'fx-see', 'fx-check-choice', 'fx-check-tf', 'fx-rule'],
      });
    expect(run).not.toThrow();
    expect(run()).toBe(shorter.findIndex((s) => s.key === 'fx-build'));
  });

  test('a missed check removed while its Again step was pending: the Again step is gone and resume is safe', () => {
    const without = STEPS.filter((s) => s.id !== 'fx-check-tf');
    const missed = results({ checks: { 'fx-check-tf': wrong } });
    let shorter: PlayerStep[] = [];
    expect(() => {
      shorter = buildSteps(without, missed);
    }).not.toThrow();
    expect(keys(shorter)).not.toContain('fx-check-tf:again');
    expect(keys(shorter)).toEqual(without.map((s) => s.id));
    let index = -1;
    expect(() => {
      index = startIndex(shorter, {
        lastStepId: 'fx-check-tf:again',
        stepsSeen: ['fx-hook', 'fx-explain', 'fx-see', 'fx-check-choice', 'fx-check-tf', 'fx-check-tf:again'],
      });
    }).not.toThrow();
    expect(index).toBe(shorter.findIndex((s) => s.key === 'fx-build'));
  });
});

describe('stepGate', () => {
  test('an unanswered check or Again is "answer"', () => {
    const list = buildSteps(STEPS, results({ checks: { 'fx-check-tf': wrong } }));
    expect(stepGate(at(list, 'fx-check-choice'), EMPTY_RESULTS, ctx())).toBe('answer');
    expect(stepGate(at(list, 'fx-check-tf:again'), results({ checks: { 'fx-check-tf': wrong } }), ctx())).toBe('answer');
  });

  test('an answered check or Again is "open"', () => {
    const r = results({ checks: { 'fx-check-tf': wrong, 'fx-check-choice': right }, agains: { 'fx-check-tf': right } });
    const list = buildSteps(STEPS, r);
    expect(stepGate(at(list, 'fx-check-choice'), r, ctx())).toBe('open');
    expect(stepGate(at(list, 'fx-check-tf'), r, ctx())).toBe('open');
    expect(stepGate(at(list, 'fx-check-tf:again'), r, ctx())).toBe('open');
  });

  test('a revealed check counts as answered', () => {
    const r = results({ checks: { 'fx-check-choice': revealed } });
    expect(stepGate(at(buildSteps(STEPS, r), 'fx-check-choice'), r, ctx())).toBe('open');
  });

  test('an unsolved build is "answer", a solved one is "open"', () => {
    expect(stepGate(at(PLAIN, 'fx-build'), EMPTY_RESULTS, ctx())).toBe('answer');
    expect(stepGate(at(PLAIN, 'fx-build'), results({ puzzles: { 'fx-build': unsolved } }), ctx())).toBe('answer');
    expect(stepGate(at(PLAIN, 'fx-build'), results({ puzzles: { 'fx-build': solved } }), ctx())).toBe('open');
  });

  test('a See it step is "frames" until seeDone', () => {
    expect(stepGate(at(PLAIN, 'fx-see'), EMPTY_RESULTS, ctx())).toBe('frames');
    expect(stepGate(at(PLAIN, 'fx-see'), EMPTY_RESULTS, ctx({ seeDone: true }))).toBe('open');
  });

  test('an unrevealed probe is "reveal", a revealed one is "open"', () => {
    expect(stepGate(at(PLAIN, 'fx-probe'), EMPTY_RESULTS, ctx())).toBe('reveal');
    expect(stepGate(at(PLAIN, 'fx-probe'), EMPTY_RESULTS, ctx({ probeRevealed: true }))).toBe('open');
  });

  test('reading steps are always "open"', () => {
    for (const id of ['fx-hook', 'fx-explain', 'fx-rule']) {
      expect(stepGate(at(PLAIN, id), EMPTY_RESULTS, ctx())).toBe('open');
    }
  });
});

describe('primaryAction', () => {
  const last = (c: Partial<GateContext> = {}) => ({ ...ctx(c), isLast: true });
  const notLast = (c: Partial<GateContext> = {}) => ({ ...ctx(c), isLast: false });

  test('an unanswered check with canCheck false is a disabled check', () => {
    expect(primaryAction(at(PLAIN, 'fx-check-choice'), EMPTY_RESULTS, notLast({ canCheck: false }))).toEqual({
      kind: 'check',
      enabled: false,
    });
  });

  test('an unanswered check with canCheck true is an enabled check, even as the last step', () => {
    expect(primaryAction(at(PLAIN, 'fx-check-choice'), EMPTY_RESULTS, notLast({ canCheck: true }))).toEqual({
      kind: 'check',
      enabled: true,
    });
    expect(primaryAction(at(PLAIN, 'fx-check-choice'), EMPTY_RESULTS, last({ canCheck: true }))).toEqual({
      kind: 'check',
      enabled: true,
    });
  });

  test('an unsolved build is a check button', () => {
    expect(primaryAction(at(PLAIN, 'fx-build'), EMPTY_RESULTS, notLast({ canCheck: true }))).toEqual({
      kind: 'check',
      enabled: true,
    });
  });

  test('the answered last step is an enabled finish', () => {
    const r = results({ checks: { 'fx-check-choice': right } });
    expect(primaryAction(at(buildSteps(STEPS, r), 'fx-check-choice'), r, last())).toEqual({
      kind: 'finish',
      enabled: true,
    });
  });

  test('an answered step that is not last is an enabled continue', () => {
    const r = results({ checks: { 'fx-check-choice': right } });
    expect(primaryAction(at(buildSteps(STEPS, r), 'fx-check-choice'), r, notLast())).toEqual({
      kind: 'continue',
      enabled: true,
    });
  });

  test('a reading step is continue, or finish when last', () => {
    expect(primaryAction(at(PLAIN, 'fx-hook'), EMPTY_RESULTS, notLast())).toEqual({ kind: 'continue', enabled: true });
    expect(primaryAction(at(PLAIN, 'fx-rule'), EMPTY_RESULTS, last())).toEqual({ kind: 'finish', enabled: true });
  });

  test('an unrevealed probe is a disabled continue', () => {
    expect(primaryAction(at(PLAIN, 'fx-probe'), EMPTY_RESULTS, notLast())).toEqual({ kind: 'continue', enabled: false });
  });

  test('an unrevealed probe as the last step is a disabled finish', () => {
    expect(primaryAction(at(PLAIN, 'fx-probe'), EMPTY_RESULTS, last())).toEqual({ kind: 'finish', enabled: false });
  });

  test('a revealed probe is an enabled continue', () => {
    expect(primaryAction(at(PLAIN, 'fx-probe'), EMPTY_RESULTS, notLast({ probeRevealed: true }))).toEqual({
      kind: 'continue',
      enabled: true,
    });
  });

  test('a See it step is a disabled continue until seeDone', () => {
    expect(primaryAction(at(PLAIN, 'fx-see'), EMPTY_RESULTS, notLast())).toEqual({ kind: 'continue', enabled: false });
    expect(primaryAction(at(PLAIN, 'fx-see'), EMPTY_RESULTS, notLast({ seeDone: true }))).toEqual({
      kind: 'continue',
      enabled: true,
    });
  });
});

describe('showSkip', () => {
  test('is false on a hook and on an answered check', () => {
    expect(showSkip(at(PLAIN, 'fx-hook'), EMPTY_RESULTS)).toBe(false);
    const r = results({ checks: { 'fx-check-choice': right } });
    expect(showSkip(at(buildSteps(STEPS, r), 'fx-check-choice'), r)).toBe(false);
  });

  test('is true on an unanswered check, Again, or build', () => {
    expect(showSkip(at(PLAIN, 'fx-check-choice'), EMPTY_RESULTS)).toBe(true);
    const r = results({ checks: { 'fx-check-tf': wrong } });
    expect(showSkip(at(buildSteps(STEPS, r), 'fx-check-tf:again'), r)).toBe(true);
    expect(showSkip(at(PLAIN, 'fx-build'), EMPTY_RESULTS)).toBe(true);
  });

  test('is false on an answered Again and a solved build', () => {
    const r = results({ checks: { 'fx-check-tf': wrong }, agains: { 'fx-check-tf': wrong }, puzzles: { 'fx-build': solved } });
    const list = buildSteps(STEPS, r);
    expect(showSkip(at(list, 'fx-check-tf:again'), r)).toBe(false);
    expect(showSkip(at(list, 'fx-build'), r)).toBe(false);
  });

  test('is false on See it, probe, and rule steps', () => {
    for (const id of ['fx-see', 'fx-probe', 'fx-rule', 'fx-explain']) {
      expect(showSkip(at(PLAIN, id), EMPTY_RESULTS)).toBe(false);
    }
  });
});

describe('mergeResults', () => {
  const nailed: ProbeRating = 'nailed';
  const missed: ProbeRating = 'missed';

  test('local wins for the same check, and view-only entries are kept', () => {
    const fromView = results({ checks: { 'fx-check-choice': right, 'fx-check-tf': wrong } });
    const local = results({ checks: { 'fx-check-choice': wrong } });
    const merged = mergeResults(fromView, local);
    expect(merged.checks['fx-check-choice']).toEqual(wrong);
    expect(merged.checks['fx-check-tf']).toEqual(wrong);
  });

  test('local-only entries are added', () => {
    const merged = mergeResults(EMPTY_RESULTS, results({ checks: { 'fx-check-tf': right } }));
    expect(merged.checks).toEqual({ 'fx-check-tf': right });
  });

  test('merges agains, puzzles, and probes per key the same way', () => {
    const fromView = results({
      agains: { 'fx-check-tf': wrong },
      puzzles: { 'fx-build': unsolved, other: solved },
      probes: { 'fx-probe': missed, other: missed },
    });
    const local = results({
      agains: { 'fx-check-tf': right },
      puzzles: { 'fx-build': solved },
      probes: { 'fx-probe': nailed },
    });
    const merged = mergeResults(fromView, local);
    expect(merged.agains['fx-check-tf']).toEqual(right);
    expect(merged.puzzles).toEqual({ 'fx-build': solved, other: solved });
    expect(merged.probes).toEqual({ 'fx-probe': nailed, other: missed });
  });

  test('two empty results merge to empty, and the inputs are not changed', () => {
    expect(mergeResults(EMPTY_RESULTS, EMPTY_RESULTS)).toEqual(EMPTY_RESULTS);
    const fromView = results({ checks: { a: right } });
    const local = results({ checks: { b: wrong } });
    mergeResults(fromView, local);
    expect(fromView.checks).toEqual({ a: right });
    expect(local.checks).toEqual({ b: wrong });
    expect(EMPTY_RESULTS).toEqual({ checks: {}, agains: {}, puzzles: {}, probes: {} });
  });
});
