// The app's view of the content: a small catalog that is always loaded, plus lazy loaders for the heavy parts.
// No Node modules. The generated `catalog.ts` and `loaders.ts` are what the app passes in.
import type { Id } from './schema/index.ts';
import type {
  BuiltLesson,
  Catalog,
  ContentApi,
  ContentLoaders,
  LessonQuestion,
  LessonSummary,
  PoolScope,
  UnitSummary,
} from './types.ts';

/** A lesson, unit, course, or mock ID that the content doesn't have. */
export class ContentNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ContentNotFoundError';
  }
}

const notFound = (what: string, id: Id): ContentNotFoundError => new ContentNotFoundError(`No ${what} "${id}".`);

/** A map lookup that ignores inherited keys such as `constructor`. */
function own<T>(record: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(record, key) ? record[key] : undefined;
}

export function createContentApi(catalog: Catalog, loaders: ContentLoaders): ContentApi {
  const courses = new Map(catalog.courses.map((course) => [course.id, course]));
  const units = new Map(catalog.units.map((unit) => [unit.id, unit]));
  const lessons = new Map(catalog.lessons.map((lesson) => [lesson.id, lesson]));

  const getCourse = (id: Id) => courses.get(id);
  const getUnit = (id: Id) => units.get(id);
  const getLesson = (id: Id) => lessons.get(id);

  /** The items a parent lists, in its order, skipping any ID the catalog doesn't know. */
  const pick = <T,>(ids: readonly Id[], from: Map<Id, T>): T[] =>
    ids.flatMap((id) => {
      const item = from.get(id);
      return item === undefined ? [] : [item];
    });

  const unitsOf = (courseId: Id): UnitSummary[] => pick(getCourse(courseId)?.units ?? [], units);
  const lessonsOf = (unitId: Id): LessonSummary[] => pick(getUnit(unitId)?.lessons ?? [], lessons);

  function lessonsInPathOrder(): LessonSummary[] {
    return pick(catalog.path.courses, courses).flatMap((course) =>
      unitsOf(course.id).flatMap((unit) => lessonsOf(unit.id)),
    );
  }

  async function loadLesson(id: Id): Promise<BuiltLesson> {
    const load = own(loaders.lesson, id);
    if (load === undefined) throw notFound('lesson', id);
    return load();
  }

  async function loadCoursePool(id: Id): Promise<LessonQuestion[]> {
    const load = own(loaders.pool, id);
    if (load === undefined) throw notFound('course', id);
    return load();
  }

  async function loadQuestionPool(scope: PoolScope): Promise<LessonQuestion[]> {
    switch (scope.kind) {
      case 'all':
        return (await Promise.all(catalog.courses.map((course) => loadCoursePool(course.id)))).flat();
      case 'course':
        if (getCourse(scope.id) === undefined) throw notFound('course', scope.id);
        return loadCoursePool(scope.id);
      case 'unit': {
        const unit = getUnit(scope.id);
        if (unit === undefined) throw notFound('unit', scope.id);
        const inUnit = new Set(unit.lessons);
        return (await loadCoursePool(unit.courseId)).filter((question) => inUnit.has(question.lessonId));
      }
      case 'lesson': {
        const lesson = getLesson(scope.id);
        if (lesson === undefined) throw notFound('lesson', scope.id);
        return (await loadCoursePool(lesson.courseId)).filter((question) => question.lessonId === lesson.id);
      }
    }
  }

  async function loadMock(id: Id) {
    const load = own(loaders.mock, id);
    if (load === undefined) throw notFound('mock', id);
    return load();
  }

  async function loadLessonFigures(lessonId: Id) {
    if (getLesson(lessonId) === undefined) throw notFound('lesson', lessonId);
    const load = own(loaders.figures, lessonId);
    return load === undefined ? {} : load();
  }

  return {
    catalog,
    getCourse,
    getUnit,
    getLesson,
    unitsOf,
    lessonsOf,
    lessonsInPathOrder,
    loadLesson,
    loadQuestionPool,
    loadMock,
    loadFaq: () => loaders.faq(),
    loadRules: () => loaders.rules(),
    loadLessonFigures,
  };
}
