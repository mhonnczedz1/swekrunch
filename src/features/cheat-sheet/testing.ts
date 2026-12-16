import type { Catalog, RuleEntry } from '@/content/types';
import type { CheatSheetView } from '@/store/views/cheat-sheet';

/** A small catalog for tests and the lab: only the fields the cheat sheet reads are real. */
export function makeCatalog(
  courses: { id: string; title: string; units: { id: string; title: string; lessons: { id: string; title: string }[] }[] }[],
): Catalog {
  return {
    path: { id: 'path', title: 'Path', courses: courses.map((c) => c.id) },
    courses: courses.map((c) => ({ id: c.id, title: c.title, units: c.units.map((u) => u.id) })),
    units: courses.flatMap((c) => c.units.map((u) => ({ id: u.id, title: u.title, lessons: u.lessons.map((l) => l.id) }))),
    lessons: courses.flatMap((c) =>
      c.units.flatMap((u) => u.lessons.map((l) => ({ id: l.id, title: l.title, courseId: c.id, unitId: u.id }))),
    ),
    mocks: [],
    questionCount: 0,
  } as unknown as Catalog;
}

export function viewOf(rules: readonly RuleEntry[], savedIds: readonly string[]): CheatSheetView {
  const byId = new Map(rules.map((r) => [r.id, r]));
  const saved = savedIds.map((id, i) => ({ ruleId: id, lesson: byId.get(id)?.lessonId ?? 'gone', savedAt: 1000 + i }));
  return { rules: saved, latest: saved.at(-1) ?? null };
}

export const SAMPLE_CATALOG = makeCatalog([
  {
    id: 'c1',
    title: 'Core Patterns',
    units: [
      { id: 'u1', title: 'Hash tables', lessons: [{ id: 'l1', title: 'Collisions and load factor' }] },
      { id: 'u2', title: 'Two pointers', lessons: [{ id: 'l2', title: 'Sorted pairs' }] },
    ],
  },
]);

export const SAMPLE_RULES: RuleEntry[] = [
  { id: 'r1', lessonId: 'l1', courseId: 'c1', unitId: 'u1', text: 'More than about 3/4 full? Grow the table.', spot: false },
  { id: 'r2', lessonId: 'l1', courseId: 'c1', unitId: 'u1', text: 'Need a **count** by key? Use a map.', spot: true },
  { id: 'r3', lessonId: 'l2', courseId: 'c1', unitId: 'u2', text: 'Sorted input and a pair? Walk from both ends.', spot: false },
  { id: 'r4', lessonId: 'l2', courseId: 'c1', unitId: 'u2', text: 'Not saved by the learner.', spot: false },
];
