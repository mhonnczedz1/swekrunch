/**
 * Catalog stub. The content-format feature replaces these bodies with a read of the generated content
 * index; the signatures are fixed. Every dynamic route builds its static params from here.
 */

export function listCourseParams(): { course: string }[] {
  return [{ course: 'data-structures' }];
}

export function listUnitParams(): { course: string; unit: string }[] {
  return [{ course: 'data-structures', unit: 'hash-maps' }];
}

export function listLessonParams(): { course: string; unit: string; lesson: string }[] {
  return [{ course: 'data-structures', unit: 'hash-maps', lesson: 'collisions-and-load-factor' }];
}

export function listMockParams(): { mock: string }[] {
  return [{ mock: 'url-shortener' }];
}
