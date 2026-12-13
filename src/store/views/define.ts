export interface LessonRef {
  course: string;
  unit: string;
  lesson: string;
}

/** The lessons in path order. */
export interface CatalogIndex {
  lessons: readonly LessonRef[];
}
