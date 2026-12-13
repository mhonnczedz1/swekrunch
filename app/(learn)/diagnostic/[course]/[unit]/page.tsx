import { listCourseParams, listUnitParams } from '@/content/catalog';
import { DiagnosticPlaceholder } from './placeholder';

export const dynamicParams = false;

/** One diagnostic per unit, plus `all` for the whole course. */
export function generateStaticParams() {
  return [...listUnitParams(), ...listCourseParams().map(({ course }) => ({ course, unit: 'all' }))];
}

export default async function Page({ params }: { params: Promise<{ course: string; unit: string }> }) {
  const { course, unit } = await params;
  return (
    <>
      <h1>Diagnostic: {unit === 'all' ? 'whole course' : unit}</h1>
      <DiagnosticPlaceholder course={course} unit={unit} />
    </>
  );
}
