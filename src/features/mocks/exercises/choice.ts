import { isRecord } from './pick-shared';
import type { ExerciseNote, ExerciseLogic } from './types';

export const choiceLogic: ExerciseLogic<'choice'> = {
  empty: () => ({ option: null }),
  restore(ex, raw) {
    const id = isRecord(raw) ? raw.option : null;
    return { option: typeof id === 'string' && ex.options.some((option) => option.id === id) ? id : null };
  },
  fill: (_ex, answer) => (answer.option === null ? 'empty' : 'complete'),
  check(ex, answer) {
    const right = ex.options.find((option) => option.id === ex.answer);
    const chosen = ex.options.find((option) => option.id === answer.option);
    const notes: ExerciseNote[] = [];
    if (chosen) notes.push({ ref: chosen.id, ok: chosen.id === ex.answer, label: chosen.text, why: chosen.why });
    if (right && right.id !== chosen?.id) notes.push({ ref: right.id, ok: false, label: right.text, why: right.why });
    return { verdict: chosen && chosen.id === ex.answer ? 'right' : 'wrong', notes };
  },
  reveal: (ex) => ({ option: ex.answer }),
};
