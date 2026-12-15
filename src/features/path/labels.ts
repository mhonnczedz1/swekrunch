import type { PathCourse, PathLesson, PathUnit } from './model';

export function bannerLines(course: PathCourse): [string, string, string] {
  return [`Course ${course.number} of ${course.of}`, course.title, `${course.built} of ${course.total} built`];
}

export function unitCaption(unit: PathUnit): string {
  return unit.here ? 'You are here' : `${unit.built} of ${unit.lessons.length} built`;
}

export function buildingLabel(lesson: PathLesson): string {
  const { state } = lesson;
  if (state.kind === 'not-started') return `${lesson.title}: not started`;
  if (state.kind === 'in-progress') return `${lesson.title}: in progress`;
  return `${lesson.title}: level ${state.level} of 3${state.due ? ', due for review' : ''}`;
}
