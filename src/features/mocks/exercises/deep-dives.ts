import { isRecord } from './pick-shared';
import type { ExerciseLogic, Verdict } from './types';

export const deepDivesLogic: ExerciseLogic<'deep-dives'> = {
  empty: (ex) => ({ picks: Object.fromEntries(ex.items.map((item) => [item.id, null])) }),
  restore(ex, raw) {
    const picks: Record<string, string | null> = {};
    const saved = isRecord(raw) && isRecord(raw.picks) ? raw.picks : {};
    for (const item of ex.items) {
      const id = saved[item.id];
      picks[item.id] = typeof id === 'string' && item.options.some((option) => option.id === id) ? id : null;
    }
    return { picks };
  },
  fill(ex, answer) {
    const picked = ex.items.filter((item) => answer.picks[item.id] != null).length;
    if (picked === 0) return 'empty';
    return picked < ex.items.length ? 'partial' : 'complete';
  },
  check(ex, answer) {
    const notes = ex.items.map((item) => {
      const pick = answer.picks[item.id] ?? null;
      const chosen = item.options.find((option) => option.id === pick);
      const right = item.options.find((option) => option.id === item.answer);
      const ok = chosen !== undefined && chosen.id === item.answer;
      return { ref: item.id, ok, label: item.bottleneck, why: (chosen ?? right)?.why ?? '' };
    });
    const rightCount = notes.filter((note) => note.ok).length;
    const verdict: Verdict = rightCount === notes.length ? 'right' : rightCount === 0 ? 'wrong' : 'partly';
    return { verdict, notes };
  },
  reveal: (ex) => ({ picks: Object.fromEntries(ex.items.map((item) => [item.id, item.answer])) }),
};
