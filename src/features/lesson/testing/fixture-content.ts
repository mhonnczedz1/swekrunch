import { createContentApi } from '@/content/api';
import type { Catalog, ContentApi, ContentLoaders } from '@/content/types';

// Test data: the fixture unit as a path catalog, so the finish screen can draw its island without the real catalog.
const LOADERS: ContentLoaders = {
  lesson: {},
  pool: {},
  mock: {},
  faq: () => Promise.reject(new Error('no FAQ in the fixture')),
  rules: () => Promise.resolve([]),
  figures: {},
};

const lesson = (id: string, title: string) => ({
  id,
  title,
  courseId: 'fx-course',
  unitId: 'fx-unit',
  concepts: [],
  questionCount: 0,
  ruleIds: [],
});

export const FIXTURE_PATH_CATALOG: Catalog = {
  path: { id: 'fx-path', title: 'Fixture path', courses: ['fx-course'] },
  courses: [{ id: 'fx-course', title: 'Fixture course', summary: 'Fixture course', district: 'city', units: ['fx-unit'], questionCount: 0 }],
  units: [
    {
      id: 'fx-unit',
      title: 'Fixture unit',
      lessons: ['fx-lesson', 'fx-lesson-2'],
      diagnostic: { questions: 10, pass: 9 },
      courseId: 'fx-course',
      questionCount: 0,
    },
  ],
  lessons: [lesson('fx-lesson', 'Fixture lesson'), lesson('fx-lesson-2', 'Second fixture lesson')],
  mocks: [],
  questionCount: 0,
};

export const FIXTURE_PATH_CONTENT: ContentApi = createContentApi(FIXTURE_PATH_CATALOG, LOADERS);
