import { listLessonParams } from '@/content/catalog';
import { LessonPlayerPlaceholder } from './placeholder';

export const dynamicParams = false;

export function generateStaticParams() {
  return listLessonParams();
}

export default async function Page({ params }: { params: Promise<{ course: string; unit: string; lesson: string }> }) {
  const { course, unit, lesson } = await params;
  return (
    <>
      <h1>Lesson: {lesson}</h1>
      <LessonPlayerPlaceholder course={course} unit={unit} lesson={lesson} />
    </>
  );
}
