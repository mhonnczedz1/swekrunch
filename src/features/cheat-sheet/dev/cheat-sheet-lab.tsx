'use client';

import { useSyncExternalStore } from 'react';
import type { RuleEntry } from '@/content/types';
import { CheatSheetPage } from '../cheat-sheet-page';
import { makeCatalog, viewOf } from '../testing';

const COURSES = [
  { id: 'lab-c1', title: 'Core Patterns', units: ['Hash tables', 'Two pointers', 'Sliding window', 'Stacks'] },
  { id: 'lab-c2', title: 'Data Structures', units: ['Trees', 'Heaps', 'Graphs'] },
  { id: 'lab-c3', title: 'System Design', units: ['Caching', 'Queues'] },
];

const TEXTS = [
  'More than about 3/4 full? Grow the table.',
  'Need a count by key? Use a map.',
  'Sorted input and a pair? Walk from both ends.',
  'A long unbroken token: Supercalifragilisticexpialidocious_Supercalifragilisticexpialidocious_ends.',
  'Repeated lookups on the same input? Cache the answer before you grow the code.',
  'Need the smallest item again and again? Reach for a heap.',
];

// 40 rules over 3 courses, in path order. Every fifth rule is a "how to spot it" rule.
function build() {
  const units = COURSES.flatMap((c) => c.units.map((title, i) => ({ course: c.id, id: `${c.id}-u${i}`, title })));
  const rules: RuleEntry[] = [];
  for (let n = 0; n < 40; n++) {
    const u = units[Math.floor((n * units.length) / 40)]!;
    rules.push({
      id: `r${n}`,
      lessonId: `${u.id}-l`,
      courseId: u.course,
      unitId: u.id,
      text: `${TEXTS[n % TEXTS.length]} (${n + 1})`,
      spot: n % 5 === 0,
    });
  }
  const catalog = makeCatalog(
    COURSES.map((c) => ({
      id: c.id,
      title: c.title,
      units: c.units.map((title, i) => ({
        id: `${c.id}-u${i}`,
        title,
        lessons: [{ id: `${c.id}-u${i}-l`, title: `${title} lesson` }],
      })),
    })),
  );
  return { catalog, rules, saved: viewOf(rules, rules.map((r) => r.id)) };
}

const DATA = build();

/**
 * Dev-only lab at /dev/cheat-sheet for the Playwright suite: the page with 40 generated rules over 3 courses,
 * between stand-ins for the two app navs, which the print stylesheet hides.
 */
export function CheatSheetLab() {
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  return (
    <div data-cheat-lab="" data-hydrated={hydrated ? 'true' : 'false'}>
      <nav aria-label="Main">
        <a href="/dev/cheat-sheet">Path</a>
      </nav>
      <CheatSheetPage catalog={DATA.catalog} rules={DATA.rules} saved={DATA.saved} upNext={null} />
      <nav aria-label="Tabs">
        <a href="/dev/cheat-sheet">Tabs</a>
      </nav>
    </div>
  );
}
