import { needOf, pickFill, pickNotes, pickVerdict, restorePicks } from './pick-shared';
import type { ExerciseLogic } from './types';

export const pickLogic: ExerciseLogic<'pick'> = {
  empty: () => ({ options: [] }),
  restore: (ex, raw) => ({ options: restorePicks(ex.options, raw, ex.max) }),
  fill: (ex, answer) => pickFill(answer.options.length, ex.min),
  check(ex, answer) {
    const { verdict } = pickVerdict(ex, answer.options);
    const notes = pickNotes(ex.options, answer.options, (option) => ({
      ref: option.id,
      ok: option.correct,
      label: option.text,
      why: option.why,
    }));
    return { verdict, notes };
  },
  reveal(ex) {
    const need = needOf(ex);
    return { options: ex.options.filter((option) => option.correct).slice(0, need).map((option) => option.id) };
  },
};
