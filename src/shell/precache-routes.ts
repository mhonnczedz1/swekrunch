import { listCourseParams, listLessonParams, listMockParams, listUnitParams } from '@/content/catalog';

/** Every generated page, so the service worker can precache each one and the whole app works offline. */
export function precacheRoutes(): string[] {
  return [
    '/',
    '/courses',
    ...listCourseParams().map((p) => `/courses/${p.course}`),
    ...listLessonParams().map((p) => `/learn/${p.course}/${p.unit}/${p.lesson}`),
    '/review',
    ...listUnitParams().flatMap((p) => [`/diagnostic/${p.course}/${p.unit}`]),
    ...[...new Set(listUnitParams().map((p) => p.course))].map((course) => `/diagnostic/${course}/all`),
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
}
