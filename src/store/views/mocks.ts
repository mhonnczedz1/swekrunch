import { z } from 'zod';
import { defineView } from './define';

type Mode = 'practice' | 'mock';
type Level = 0 | 1 | 2 | 3;
type Score = 1 | 2 | 3;

export interface MockStepExtras {
  mode: Mode;
  exercise: string; // the step's exercise type when saved
  hintLevel: Level;
  checked: 'right' | 'partly' | 'wrong' | null; // Practice Check result
  spentMs: number; // integer, 0 to 86_400_000: visible time on the step so far
  selfScore: Score | null; // the debrief rubric
  current: string; // the step the learner is on after this event
  phase: 'steps' | 'debrief';
}

export const MockStepExtrasSchema: z.ZodType<MockStepExtras> = z.looseObject({
  mode: z.enum(['practice', 'mock']),
  exercise: z.string().min(1),
  hintLevel: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
  checked: z.enum(['right', 'partly', 'wrong']).nullable(),
  spentMs: z.number().int().min(0).max(86_400_000),
  selfScore: z.union([z.literal(1), z.literal(2), z.literal(3)]).nullable(),
  current: z.string().min(1),
  phase: z.enum(['steps', 'debrief']),
});

export interface MockStepRecord {
  answer: unknown;
  exercise: string;
  hintLevel: Level;
  checked: MockStepExtras['checked'];
  spentMs: number;
  selfScore: Score | null;
  at: number;
}

export interface MockRun {
  runId: string;
  mockId: string;
  mode: Mode;
  startedAt: number;
  lastAt: number;
  current: string;
  phase: 'steps' | 'debrief';
  steps: Record<string, MockStepRecord>;
  done: { at: number; selfScores: Record<string, Score> } | null;
}

export interface MockHistoryEntry {
  runId: string;
  mockId: string;
  mode: Mode;
  startedAt: number;
  finishedAt: number;
  selfScores: Record<string, Score>;
  averageScore: number | null;
  totalSpentMs: number;
}

export interface MocksView {
  runs: Record<string, MockRun>;
  resumable: Record<string, string>; // mockId to the runId of its latest unfinished run
  history: MockHistoryEntry[]; // finished runs, newest first
}

function keptScores(raw: Record<string, number>): Record<string, Score> {
  const out: Record<string, Score> = {};
  for (const [k, v] of Object.entries(raw)) if (v === 1 || v === 2 || v === 3) out[k] = v;
  return out;
}

/** Runs of saved mocks: resume, history. Pure, and safe to replay in any device order. */
export const mocksView = defineView({
  name: 'mocks',
  compute(events): MocksView {
    const runs = new Map<string, MockRun>(); // Map, so a run ID like "__proto__" is only data
    for (const e of events) {
      if (e.type === 'mock.step') {
        const parsed = MockStepExtrasSchema.safeParse(e.payload);
        if (!parsed.success) continue;
        const x = parsed.data;
        let run = runs.get(e.payload.runId);
        if (!run) {
          run = {
            runId: e.payload.runId,
            mockId: e.payload.mockId,
            mode: x.mode,
            startedAt: e.at,
            lastAt: e.at,
            current: x.current,
            phase: x.phase,
            steps: Object.create(null) as Record<string, MockStepRecord>,
            done: null,
          };
          runs.set(run.runId, run);
        }
        if (run.done) continue; // frozen at its first mock.done
        run.lastAt = e.at;
        run.current = x.current;
        run.phase = x.phase;
        const prev = run.steps[e.payload.step];
        run.steps[e.payload.step] = {
          answer: e.payload.answer,
          exercise: x.exercise,
          hintLevel: Math.max(prev?.hintLevel ?? 0, x.hintLevel) as Level,
          checked: x.checked,
          spentMs: Math.max(prev?.spentMs ?? 0, x.spentMs),
          selfScore: x.selfScore,
          at: e.at,
        };
      } else if (e.type === 'mock.done') {
        let run = runs.get(e.payload.runId);
        if (!run) {
          run = {
            runId: e.payload.runId,
            mockId: e.payload.mockId,
            mode: e.payload.mode,
            startedAt: e.at,
            lastAt: e.at,
            current: '',
            phase: 'debrief',
            steps: Object.create(null) as Record<string, MockStepRecord>,
            done: null,
          };
          runs.set(run.runId, run);
        }
        if (run.done) continue;
        run.done = { at: e.at, selfScores: keptScores(e.payload.selfScores) };
        run.lastAt = e.at;
      }
    }

    const resumable: Record<string, string> = {};
    const best = new Map<string, MockRun>();
    const history: MockHistoryEntry[] = [];
    for (const run of runs.values()) {
      if (run.done) {
        const scores = Object.values(run.done.selfScores);
        history.push({
          runId: run.runId,
          mockId: run.mockId,
          mode: run.mode,
          startedAt: run.startedAt,
          finishedAt: run.done.at,
          selfScores: run.done.selfScores,
          averageScore: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
          totalSpentMs: Object.values(run.steps).reduce((a, s) => a + s.spentMs, 0),
        });
        continue;
      }
      const cur = best.get(run.mockId);
      if (!cur || run.lastAt > cur.lastAt || (run.lastAt === cur.lastAt && run.runId > cur.runId)) best.set(run.mockId, run);
    }
    for (const [mockId, run] of best) resumable[mockId] = run.runId;
    history.sort((a, b) => b.finishedAt - a.finishedAt || (a.runId < b.runId ? 1 : -1));
    return { runs: Object.fromEntries(runs), resumable, history };
  },
});
