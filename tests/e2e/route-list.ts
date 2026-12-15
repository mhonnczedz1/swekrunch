// The app's route list, built from the content catalog, so specs follow the real content.
import { listCourseParams, listLessonParams, listMockParams, listUnitParams } from '../../src/content/catalog.ts';

const lessons = listLessonParams();
const first = lessons[0];
const firstUnit = listUnitParams()[0];

export const ROUTES: string[] = [
  '/',
  '/courses',
  ...listCourseParams().map((p) => `/courses/${p.course}`),
  ...(first ? [`/learn/${first.course}/${first.unit}/${first.lesson}`] : []),
  '/review',
  ...(firstUnit ? [`/diagnostic/${firstUnit.course}/${firstUnit.unit}`, `/diagnostic/${firstUnit.course}/all`] : []),
  '/daily',
  '/test-yourself',
  '/progress',
  '/cheat-sheet',
  '/faq',
  '/mock',
  ...listMockParams().map((p) => `/mock/${p.mock}`),
  '/stories',
  '/settings',
  '/account',
];

export const LESSON_ROUTES: string[] = lessons.map((p) => `/learn/${p.course}/${p.unit}/${p.lesson}`);
