import { listCourseParams } from '@/content/catalog';
import { CoursePlaceholder } from './placeholder';

export const dynamicParams = false;

export function generateStaticParams() {
  return listCourseParams();
}

export default async function Page({ params }: { params: Promise<{ course: string }> }) {
  const { course } = await params;
  return (
    <>
      <h1>Course: {course}</h1>
      <CoursePlaceholder course={course} />
    </>
  );
}
