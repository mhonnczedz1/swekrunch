'use client';

export function DiagnosticPlaceholder({ course, unit }: { course: string; unit: string }) {
  return (
    <p>
      The diagnostic quiz goes here. ({course} / {unit})
    </p>
  );
}
