import { isRecord, needOf, pickFill, pickNotes, pickVerdict, restorePicks } from './pick-shared';
import type { AnswerOf, ExerciseLogic } from './types';

const hasValue = (answer: AnswerOf<'targets'>, id: string) => {
  const value = answer.values[id];
  return typeof value === 'number' && Number.isFinite(value);
};

export const targetsLogic: ExerciseLogic<'targets'> = {
  empty: () => ({ options: [], values: {} }),
  restore(ex, raw) {
    const options = restorePicks(ex.options, raw, ex.max);
    if (!isRecord(raw) || !Array.isArray(raw.options)) return { options, values: {} };
    const values: Record<string, number | null> = {};
    if (isRecord(raw.values)) {
      for (const option of ex.options) {
        const value = raw.values[option.id];
        if (typeof value === 'number' && Number.isFinite(value)) values[option.id] = value;
      }
    }
    return { options, values };
  },
  fill(ex, answer) {
    const base = pickFill(answer.options.length, ex.min);
    if (base !== 'complete') return base;
    return answer.options.every((id) => hasValue(answer, id)) ? 'complete' : 'partial';
  },
  check(ex, answer) {
    const inRange = (option: (typeof ex.options)[number]) => {
      const value = answer.values[option.id];
      return typeof value === 'number' && value >= option.target.min && value <= option.target.max;
    };
    const base = pickVerdict(ex, answer.options);
    const outOfRange = answer.options.some((id) => {
      const option = ex.options.find((o) => o.id === id);
      return option !== undefined && option.correct && !inRange(option);
    });
    const verdict = base.verdict === 'right' && outOfRange ? 'partly' : base.verdict;
    const notes = pickNotes(ex.options, answer.options, (option) => {
      if (option.correct && !inRange(option)) {
        return { ref: option.id, ok: false, label: option.text, why: option.target.why };
      }
      return { ref: option.id, ok: option.correct, label: option.text, why: option.why };
    });
    return { verdict, notes };
  },
  reveal(ex) {
    const need = needOf(ex);
    const right = ex.options.filter((option) => option.correct).slice(0, need);
    return {
      options: right.map((option) => option.id),
      values: Object.fromEntries(right.map((option) => [option.id, (option.target.min + option.target.max) / 2])),
    };
  },
};
