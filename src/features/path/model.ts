// The path model: content plus progress, turned into plain data for the islands.
// Pure: no DOM, no engine, no store runtime (type imports only).
import type { ContentApi } from '@/content/types';
import type { ViewResult } from '@/store';

export type Level = 1 | 2 | 3;
export type BuildingState =
  | { kind: 'not-started' }
  | { kind: 'in-progress' }
  | { kind: 'built'; level: Level; due: boolean };
export type MasteryLookup = (lessonId: string) => { level: Level; due: boolean } | null;

/** Until the review-and-mastery view exists: every built lesson is level 1 and not due. */
export const noMastery: MasteryLookup = () => null;

export type PathContent = Pick<ContentApi, 'catalog' | 'unitsOf' | 'lessonsOf'>;
export interface PathProgress {
  lessons: ViewResult<'lessons'>;
  mastery: MasteryLookup;
}
export interface PathLesson {
  id: string;
  title: string;
  state: BuildingState;
}
export type LandmarkState = 'planned' | 'raised';
export interface PathUnit {
  id: string;
  courseId: string;
  title: string;
  /** 0-based over the drawn units in path order. */
  index: number;
  lessons: PathLesson[];
  built: number;
  /** Only on the course's last drawn unit. */
  landmark: LandmarkState | null;
  here: boolean;
}
export interface PathCourse {
  id: string;
  title: string;
  number: number;
  of: number;
  built: number;
  total: number;
  units: PathUnit[];
}
export interface PathModel {
  courses: PathCourse[];
  units: PathUnit[];
  here: { unitId: string; lessonId: string } | null;
}

function stateOf(id: string, progress: PathProgress): BuildingState {
  const found = Object.hasOwn(progress.lessons.lessons, id) ? progress.lessons.lessons[id] : undefined;
  if (found?.status === 'built') {
    const m = progress.mastery(id) ?? { level: 1 as Level, due: false };
    return { kind: 'built', level: m.level, due: m.due };
  }
  if (found?.status === 'in-progress') return { kind: 'in-progress' };
  return { kind: 'not-started' };
}

export function buildPathModel(content: PathContent, progress: PathProgress): PathModel {
  const upNext = progress.lessons.upNext?.lesson ?? null;
  const drawn: Omit<PathCourse, 'number' | 'of'>[] = [];
  let index = 0;
  let here: PathModel['here'] = null;

  for (const courseId of content.catalog.path.courses) {
    const summary = content.catalog.courses.find((c) => c.id === courseId);
    if (!summary) continue;
    const units: PathUnit[] = [];
    for (const u of content.unitsOf(courseId)) {
      const lessons: PathLesson[] = content
        .lessonsOf(u.id)
        .map((l) => ({ id: l.id, title: l.title, state: stateOf(l.id, progress) }));
      if (lessons.length === 0) continue;
      const isHere = upNext !== null && lessons.some((l) => l.id === upNext);
      if (isHere && !here) here = { unitId: u.id, lessonId: upNext };
      units.push({
        id: u.id,
        courseId,
        title: u.title,
        index: index++,
        lessons,
        built: lessons.filter((l) => l.state.kind === 'built').length,
        landmark: null,
        here: isHere,
      });
    }
    if (units.length === 0) continue;
    const total = units.reduce((n, u) => n + u.lessons.length, 0);
    const built = units.reduce((n, u) => n + u.built, 0);
    units[units.length - 1]!.landmark = built === total ? 'raised' : 'planned';
    drawn.push({ id: courseId, title: summary.title, built, total, units });
  }

  const courses = drawn.map((c, i) => ({ ...c, number: i + 1, of: drawn.length }));
  return { courses, units: courses.flatMap((c) => c.units), here };
}
