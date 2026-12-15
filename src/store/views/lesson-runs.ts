import { defineView } from './define';

export interface RunCheck {
  correct: boolean;
  response: string | boolean | Record<string, string> | null;
  hintsUsed: 0 | 1 | 2;
  revealed: boolean;
}
export interface RunPuzzle {
  solved: boolean;
  attempts: number;
  hintsUsed: 0 | 1 | 2;
  revealed: boolean;
}
export interface LessonRun {
  done: boolean; // a lesson.done exists
  checks: Record<string, RunCheck>; // first lesson.check with again: false, by checkId
  agains: Record<string, RunCheck>; // first lesson.check with again: true, by checkId
  puzzles: Record<string, RunPuzzle>; // by puzzleId
  probes: Record<string, 'missed' | 'partly' | 'nailed'>; // latest rating
}
export interface LessonRunsView {
  runs: Record<string, LessonRun>; // catalog lessons with at least one of these events
}

/**
 * What the lesson player needs to show a lesson's answers and resume it. Only the first run counts:
 * events after a lesson's first `lesson.done` are ignored.
 */
export const lessonRunsView = defineView({
  name: 'lessonRuns',
  compute(events, ctx): LessonRunsView {
    const inCatalog = new Set(ctx.catalog.lessons.map((l) => l.lesson));
    const runs: Record<string, LessonRun> = {};
    const closed = new Set<string>();

    const runFor = (lesson: string): LessonRun | null => {
      if (!inCatalog.has(lesson) || closed.has(lesson)) return null;
      return (runs[lesson] ??= { done: false, checks: {}, agains: {}, puzzles: {}, probes: {} });
    };

    for (const e of events) {
      switch (e.type) {
        case 'lesson.check': {
          const run = runFor(e.payload.lesson);
          if (!run) break;
          const target = e.payload.again ? run.agains : run.checks;
          if (Object.hasOwn(target, e.payload.checkId)) break; // the first answer wins
          target[e.payload.checkId] = {
            correct: e.payload.correct,
            response: e.payload.response ?? null,
            hintsUsed: e.payload.hintsUsed ?? 0,
            revealed: e.payload.revealed ?? false,
          };
          break;
        }
        case 'lesson.puzzle': {
          const run = runFor(e.payload.lesson);
          if (!run) break;
          const prev = Object.hasOwn(run.puzzles, e.payload.puzzleId) ? run.puzzles[e.payload.puzzleId] : undefined;
          run.puzzles[e.payload.puzzleId] = {
            solved: (prev?.solved ?? false) || e.payload.correct || e.payload.revealed,
            attempts: (prev?.attempts ?? 0) + (e.payload.revealed ? 0 : 1),
            hintsUsed: Math.max(prev?.hintsUsed ?? 0, e.payload.hintsUsed) as 0 | 1 | 2,
            revealed: (prev?.revealed ?? false) || e.payload.revealed,
          };
          break;
        }
        case 'lesson.probe': {
          const run = runFor(e.payload.lesson);
          if (run) run.probes[e.payload.probeId] = e.payload.rating;
          break;
        }
        case 'lesson.done': {
          const run = runFor(e.payload.lesson);
          if (!run) break;
          run.done = true;
          closed.add(e.payload.lesson);
          break;
        }
        default:
          break;
      }
    }
    return { runs };
  },
});
