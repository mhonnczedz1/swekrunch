import { isRecord } from './pick-shared';
import { withinTolerance } from './number-input';
import type { ExerciseLogic, ExerciseNote, Verdict } from './types';

export const numericLogic: ExerciseLogic<'numeric'> = {
  empty: () => ({ worthIt: null, value: null }),
  restore(_ex, raw) {
    if (!isRecord(raw)) return { worthIt: null, value: null };
    return {
      worthIt: typeof raw.worthIt === 'boolean' ? raw.worthIt : null,
      value: typeof raw.value === 'number' && Number.isFinite(raw.value) ? raw.value : null,
    };
  },
  fill(_ex, answer) {
    if (answer.worthIt === null) return 'empty';
    if (answer.worthIt === false) return 'complete';
    return answer.value === null ? 'partial' : 'complete';
  },
  check(ex, answer) {
    const worthOk = answer.worthIt === ex.worthIt.answer;
    const notes: ExerciseNote[] = [
      {
        ref: 'worth-it',
        ok: worthOk,
        label: ex.worthIt.answer ? 'Yes, the math changes the design' : 'No, the math does not change the design',
        why: ex.worthIt.why,
      },
    ];
    let valueOk = false;
    if (ex.worthIt.answer && ex.answer !== undefined) {
      valueOk =
        answer.worthIt === true &&
        answer.value !== null &&
        withinTolerance(answer.value, ex.answer, ex.tolerance ?? 0);
      notes.push({
        ref: 'value',
        ok: valueOk,
        label: `${ex.answer} ${ex.unit ?? ''}`.trim(),
        why: ex.working ?? '',
      });
    }
    const verdict: Verdict = !worthOk ? 'wrong' : !ex.worthIt.answer || valueOk ? 'right' : 'partly';
    return { verdict, notes };
  },
  reveal: (ex) => ({ worthIt: ex.worthIt.answer, value: ex.answer ?? null }),
};
