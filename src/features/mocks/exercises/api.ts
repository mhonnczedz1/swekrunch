import { isRecord } from './pick-shared';
import { orderNote, restorePlaced } from './order';
import type { ExerciseLogic, ExerciseNote, Fill, Verdict } from './types';

export const apiLogic: ExerciseLogic<'api'> = {
  empty: (ex) => ({ endpoints: Object.fromEntries(ex.endpoints.map((e) => [e.id, [] as string[]])) }),
  restore(ex, raw) {
    const saved = isRecord(raw) && isRecord(raw.endpoints) ? raw.endpoints : {};
    return {
      endpoints: Object.fromEntries(ex.endpoints.map((e) => [e.id, restorePlaced(e.puzzle, saved[e.id])])),
    };
  },
  fill(ex, answer): Fill {
    const filled = ex.endpoints.filter((e) => (answer.endpoints[e.id]?.length ?? 0) > 0).length;
    if (filled === 0) return 'empty';
    return filled < ex.endpoints.length ? 'partial' : 'complete';
  },
  check(ex, answer) {
    const notes: ExerciseNote[] = [];
    let passed = 0;
    for (const endpoint of ex.endpoints) {
      const fail = orderNote(endpoint.puzzle, answer.endpoints[endpoint.id] ?? []);
      if (fail) notes.push({ ...fail, ref: endpoint.id, label: endpoint.id });
      else {
        passed += 1;
        notes.push({ ref: endpoint.id, ok: true, label: endpoint.id, why: endpoint.puzzle.prompt });
      }
    }
    const verdict: Verdict = passed === ex.endpoints.length ? 'right' : passed === 0 ? 'wrong' : 'partly';
    return { verdict, notes };
  },
  reveal: (ex) => ({
    endpoints: Object.fromEntries(ex.endpoints.map((e) => [e.id, [...e.puzzle.answer]])),
  }),
};
