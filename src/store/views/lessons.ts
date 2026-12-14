import { defineView } from './define';
import type { LessonRef } from './define';

export type LessonStatus = 'not-started' | 'in-progress' | 'built';
export interface LessonState extends LessonRef {
  status: LessonStatus;
  builtBy: 'lesson' | 'diagnostic' | null;
  builtAt: number | null;
  lastStepId: string | null; // latest lesson.step by (at, id); the lesson player resumes on this step
  stepsSeen: string[]; // distinct step IDs in first-seen order
  lastTouchedAt: number | null; // latest lesson.step, lesson.check, lesson.puzzle, lesson.probe, or lesson.done
}
export interface GroupState {
  built: number;
  total: number;
  next: string | null;
}
export interface LessonsView {
  lessons: Record<string, LessonState>;
  units: Record<string, GroupState>; // key "<course>/<unit>"
  courses: Record<string, GroupState>; // key: course ID
  upNext: { lesson: string; reason: 'resume' | 'next' } | null;
}

type Scope = { kind: string; course?: string; unit?: string };

/** The in-progress lesson touched last, else the first not-started one in path order, else null. */
function pickNext(group: readonly LessonState[]): { lesson: string; reason: 'resume' | 'next' } | null {
  let resume: LessonState | null = null;
  for (const l of group) {
    if (l.status === 'in-progress' && (!resume || (l.lastTouchedAt ?? 0) > (resume.lastTouchedAt ?? 0))) resume = l;
  }
  if (resume) return { lesson: resume.lesson, reason: 'resume' };
  const fresh = group.find((l) => l.status === 'not-started');
  return fresh ? { lesson: fresh.lesson, reason: 'next' } : null;
}

function groupState(group: readonly LessonState[]): GroupState {
  return {
    built: group.filter((l) => l.status === 'built').length,
    total: group.length,
    next: pickNext(group)?.lesson ?? null,
  };
}

export const lessonsView = defineView({
  name: 'lessons',
  compute(events, ctx): LessonsView {
    const lessons: Record<string, LessonState> = {};
    for (const ref of ctx.catalog.lessons) {
      lessons[ref.lesson] = {
        ...ref,
        status: 'not-started',
        builtBy: null,
        builtAt: null,
        lastStepId: null,
        stepsSeen: [],
        lastTouchedAt: null,
      };
    }
    const markBuilt = (l: LessonState, by: 'lesson' | 'diagnostic', at: number) => {
      if (l.builtBy) return; // events are in (at, id) order, so the first one wins
      l.builtBy = by;
      l.builtAt = at;
    };
    const unitDiagnostics = new Map<string, Scope>(); // quizId -> scope, for unit diagnostics only

    for (const e of events) {
      switch (e.type) {
        case 'lesson.step': {
          const l = Object.hasOwn(lessons, e.payload.lesson) ? lessons[e.payload.lesson] : undefined;
          if (!l) break;
          l.lastStepId = e.payload.stepId;
          if (!l.stepsSeen.includes(e.payload.stepId)) l.stepsSeen.push(e.payload.stepId);
          l.lastTouchedAt = e.at;
          break;
        }
        case 'lesson.check':
        case 'lesson.puzzle':
        case 'lesson.probe':
        case 'lesson.done': {
          const l = Object.hasOwn(lessons, e.payload.lesson) ? lessons[e.payload.lesson] : undefined;
          if (!l) break;
          l.lastTouchedAt = e.at;
          if (e.type === 'lesson.done') markBuilt(l, 'lesson', e.at);
          break;
        }
        case 'quiz.start':
          if (e.payload.mode === 'diagnostic' && e.payload.scope.kind === 'unit') {
            unitDiagnostics.set(e.payload.quizId, e.payload.scope);
          }
          break;
        case 'quiz.done': {
          const scope = unitDiagnostics.get(e.payload.quizId);
          if (!scope || e.payload.passed !== true) break;
          for (const l of Object.values(lessons)) {
            if (l.course === scope.course && l.unit === scope.unit) markBuilt(l, 'diagnostic', e.at);
          }
          break;
        }
        default:
          break;
      }
    }

    const all = ctx.catalog.lessons.map((ref) => lessons[ref.lesson]!);
    for (const l of all) {
      l.status = l.builtBy ? 'built' : l.stepsSeen.length > 0 ? 'in-progress' : 'not-started';
    }
    const unitGroups = new Map<string, LessonState[]>();
    const courseGroups = new Map<string, LessonState[]>();
    for (const l of all) {
      const unitKey = `${l.course}/${l.unit}`;
      unitGroups.set(unitKey, [...(unitGroups.get(unitKey) ?? []), l]);
      courseGroups.set(l.course, [...(courseGroups.get(l.course) ?? []), l]);
    }
    return {
      lessons,
      units: Object.fromEntries([...unitGroups].map(([k, g]) => [k, groupState(g)])),
      courses: Object.fromEntries([...courseGroups].map(([k, g]) => [k, groupState(g)])),
      upNext: pickNext(all),
    };
  },
});
