/** The route of a lesson: /learn/<course>/<unit>/<lesson>. */
export function lessonHref(l: { courseId: string; unitId: string; id: string }): string {
  return `/learn/${l.courseId}/${l.unitId}/${l.id}`;
}
