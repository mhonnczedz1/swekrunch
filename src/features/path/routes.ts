// Where each action goes. Pure: no DOM, no store runtime.
export type UnitRef = { courseId: string; id: string };

const enc = encodeURIComponent;

/** Start, Resume, and Practice all open the lesson player; it knows a built lesson is a replay. */
export function lessonHref(unit: UnitRef, lessonId: string): string {
  return `/learn/${enc(unit.courseId)}/${enc(unit.id)}/${enc(lessonId)}`;
}

export function diagnosticHref(unit: UnitRef): string {
  return `/diagnostic/${enc(unit.courseId)}/${enc(unit.id)}`;
}

export function reviewHref(lessonId: string): string {
  return `/review?lesson=${enc(lessonId)}`;
}
