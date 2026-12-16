// The shapes the content build produces. Plain Node loads this file, so it holds `import type` only.
import type { LessonFigures } from './figures.ts';
import type { CommonQuestion, Concept, Course, Faq, Id, Inline, Lesson, Mock, Path, PoolQuestion, Unit } from './schema/index.ts';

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

// ---------------------------------------------------------------------------
// What the app sees: the catalog (always loaded, small) and the loaders (one lazy import per piece).
// ---------------------------------------------------------------------------

export type CourseSummary = Course & { questionCount: number };
export type UnitSummary = BuiltUnit & { questionCount: number };
export type LessonSummary = {
  id: Id;
  title: string;
  summary?: string;
  courseId: Id;
  unitId: Id;
  concepts: Concept[];
  questionCount: number;
  /** IDs of the lesson's `rule` steps. */
  ruleIds: Id[];
};
export type MockSummary = { id: Id; title: string; kind: Mock['kind'] };

export type Catalog = {
  path: Path;
  courses: CourseSummary[];
  units: UnitSummary[];
  lessons: LessonSummary[];
  mocks: MockSummary[];
  questionCount: number;
};

export type FaqIndex = {
  app: Faq;
  /** Every lesson's common questions, tagged with where they live. */
  lessons: (CommonQuestion & { lessonId: Id; courseId: Id; unitId: Id })[];
};

/** One rule of thumb (a lesson's `rule` step), for the cheat sheet. */
export type RuleEntry = { id: Id; lessonId: Id; courseId: Id; unitId: Id; text: Inline; spot: boolean };

export type PoolScope = { kind: 'lesson' | 'unit' | 'course'; id: Id } | { kind: 'all' };

export type ContentLoaders = {
  lesson: Record<Id, () => Promise<BuiltLesson>>;
  /** Keyed by course ID. */
  pool: Record<Id, () => Promise<LessonQuestion[]>>;
  mock: Record<Id, () => Promise<Mock>>;
  faq: () => Promise<FaqIndex>;
  /** Every rule step, in path order, then step order. */
  rules: () => Promise<RuleEntry[]>;
  /** Only lessons that have a `figures.tsx`. */
  figures: Record<Id, () => Promise<LessonFigures>>;
};

export type ContentApi = {
  catalog: Catalog;
  getCourse(id: Id): CourseSummary | undefined;
  getUnit(id: Id): UnitSummary | undefined;
  getLesson(id: Id): LessonSummary | undefined;
  unitsOf(courseId: Id): UnitSummary[];
  lessonsOf(unitId: Id): LessonSummary[];
  lessonsInPathOrder(): LessonSummary[];
  loadLesson(id: Id): Promise<BuiltLesson>;
  loadQuestionPool(scope: PoolScope): Promise<LessonQuestion[]>;
  loadMock(id: Id): Promise<Mock>;
  loadFaq(): Promise<FaqIndex>;
  loadRules(): Promise<RuleEntry[]>;
  /** `{}` for a lesson with no `figures.tsx`. */
  loadLessonFigures(lessonId: Id): Promise<LessonFigures>;
};
