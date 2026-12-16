'use client';

export function LessonPlayerPlaceholder({ course, unit, lesson }: { course: string; unit: string; lesson: string }) {
  return (
    <p>
      The lesson player goes here. ({course} / {unit} / {lesson})
    </p>
  );
}
