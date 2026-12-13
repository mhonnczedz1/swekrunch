// The shapes the content build produces. Plain Node loads this file, so it holds `import type` only.
import type { Course, Faq, Id, Lesson, Mock, Path, PoolQuestion, Unit } from './schema/index.ts';

/** A question as the review pool holds it: a check step (`from: 'check'`, `id` is the step ID) or a pool entry. */
export type LessonQuestion = PoolQuestion & { lessonId: Id; from: 'check' | 'pool' };

/** The text shown in the code tabs: each solution's `region show` block, or the whole file. */
export type ExampleCode = { python: string; javascript: string; go: string };

export type BuiltLesson = Lesson & {
  courseId: Id;
  unitId: Id;
  questionPool: LessonQuestion[];
  reviewItems: Id[];
  exampleCode: ExampleCode | null;
};

export type BuiltUnit = Unit & { courseId: Id };

/** One place a lesson draws a figure, for the figure checks. `file`, `line`, `column` point into the lesson YAML. */
export type FigureRefSite = {
  lessonId: Id;
  name: string;
  props: Record<string, unknown>;
  file: string;
  line: number;
  column: number;
};

export type ContentBundle = {
  path: Path;
  courses: Course[];
  units: BuiltUnit[];
  lessons: BuiltLesson[];
  mocks: Mock[];
  faq: Faq;
  figureRefs: FigureRefSite[];
  /** Lessons that have a `figures.tsx`, in bundle order. */
  lessonsWithFigures: Id[];
};
