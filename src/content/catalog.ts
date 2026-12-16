/**
 * Static params for every dynamic route, read from the generated catalog. Imports only the small generated
 * catalog (never the loaders), so the store worker can use it.
 */
import catalog from './generated/catalog.ts';

export function listCourseParams(): { course: string }[] {
  return catalog.courses.map((course) => ({ course: course.id }));
}

export function listUnitParams(): { course: string; unit: string }[] {
  return catalog.units.map((unit) => ({ course: unit.courseId, unit: unit.id }));
}

/** In path order: the local store's lessons view relies on it. */
export function listLessonParams(): { course: string; unit: string; lesson: string }[] {
  const courses = catalog.path.courses.flatMap((id) => catalog.courses.filter((course) => course.id === id));
  return courses.flatMap((course) =>
    course.units.flatMap((unitId) =>
      catalog.units
        .filter((unit) => unit.id === unitId)
        .flatMap((unit) => unit.lessons.map((lesson) => ({ course: course.id, unit: unit.id, lesson }))),
    ),
  );
}

export function listMockParams(): { mock: string }[] {
  return catalog.mocks.map((mock) => ({ mock: mock.id }));
}

/** A lesson's title for page metadata, or undefined for an unknown ID. Never loads the lesson itself. */
export function lessonTitle(id: string): string | undefined {
  return catalog.lessons.find((lesson) => lesson.id === id)?.title;
}
