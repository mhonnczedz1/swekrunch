import type { Metadata } from 'next';
import { lessonTitle, listLessonParams } from '@/content/catalog';
import { LessonRoute } from '@/features/lesson/lesson-route';

export const dynamicParams = false;

export function generateStaticParams() {
  return listLessonParams();
}

type Params = { course: string; unit: string; lesson: string };

// Only the small catalog is imported here: the page is a Server Component, and `@/content` pulls in the figures.
export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { lesson } = await params;
  return { title: lessonTitle(lesson) ?? 'Lesson' };
}

export default async function Page({ params }: { params: Promise<Params> }) {
  const { lesson } = await params;
  return <LessonRoute lessonId={lesson} />;
}
