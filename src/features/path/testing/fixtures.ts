// Test fixtures for the path feature. Never imported by app code.
import { createContentApi } from '@/content/api';
import type { Catalog, ContentApi, ContentLoaders, CourseSummary, LessonSummary, UnitSummary } from '@/content/types';
import { lessonsView } from '@/store/views/lessons';
import { runView } from '@/store/testing/fixtures';
import type { WireEvent } from '@/store';
import type { BuildingState, Level, MasteryLookup, PathUnit } from '../model';

export const EMPTY_LOADERS: ContentLoaders = {
  lesson: {},
  pool: {},
  mock: {},
  faq: () => Promise.reject(new Error('EMPTY_LOADERS has no FAQ')),
  rules: () => Promise.resolve([]),
  figures: {},
};

type UnitSpec = { id: string; title: string; lessons: readonly (readonly [id: string, title: string])[] };
type CourseSpec = { id: string; title: string; units: readonly UnitSpec[] };

/** Builds a catalog from a compact spec. Counts are zero because the path never reads them. */
function catalogOf(pathId: string, pathTitle: string, courses: readonly CourseSpec[]): Catalog {
  const courseItems: CourseSummary[] = courses.map((c) => ({
    id: c.id,
    title: c.title,
    summary: `${c.title} summary`,
    district: 'city',
    units: c.units.map((u) => u.id),
    questionCount: 0,
  }));
  const unitItems: UnitSummary[] = courses.flatMap((c) =>
    c.units.map((u) => ({
      id: u.id,
      title: u.title,
      lessons: u.lessons.map(([id]) => id),
      diagnostic: { questions: 10, pass: 9 },
      courseId: c.id,
      questionCount: 0,
    })),
  );
  const lessonItems: LessonSummary[] = courses.flatMap((c) =>
    c.units.flatMap((u) =>
      u.lessons.map(([id, title]) => ({
        id,
        title,
        courseId: c.id,
        unitId: u.id,
        concepts: [],
        questionCount: 0,
        ruleIds: [],
      })),
    ),
  );
  return {
    path: { id: pathId, title: pathTitle, courses: courses.map((c) => c.id) },
    courses: courseItems,
    units: unitItems,
    lessons: lessonItems,
    mocks: [],
    questionCount: 0,
  };
}

/** The 07 path: course `ds` (5 units, 14 lessons), then course `cp` (2 units, 6 lessons). */
export const FIXTURE_CATALOG: Catalog = catalogOf('interview-ready', 'Interview Ready', [
  {
    id: 'ds',
    title: 'Data Structures',
    units: [
      {
        id: 'arrays',
        title: 'Arrays',
        lessons: [
          ['arr-1', 'What an array really is'],
          ['arr-2', 'Two pointers on arrays'],
          ['arr-3', 'Prefix sums'],
        ],
      },
      {
        id: 'big-o',
        title: 'Big-O',
        lessons: [
          ['bo-1', 'Counting steps'],
          ['bo-2', 'Common growth rates'],
          ['bo-3', 'Space vs. time'],
        ],
      },
      {
        id: 'hash-maps',
        title: 'Hash Maps',
        lessons: [
          ['hm-1', 'What a hash map really is'],
          ['hm-2', 'Hashing: the coat-check analogy'],
          ['hm-3', 'Collisions and load factor'],
        ],
      },
      {
        id: 'trees',
        title: 'Trees',
        lessons: [
          ['tr-1', 'Trees and their terms'],
          ['tr-2', 'Traversals'],
          ['tr-3', 'Binary search trees'],
        ],
      },
      {
        id: 'graphs',
        title: 'Graphs',
        lessons: [
          ['gr-1', 'Graphs and how to store them'],
          ['gr-2', 'BFS and DFS'],
        ],
      },
    ],
  },
  {
    id: 'cp',
    title: 'Core Patterns',
    units: [
      {
        id: 'two-pointers',
        title: 'Two Pointers',
        lessons: [
          ['tp-1', 'Opposite ends'],
          ['tp-2', 'Fast and slow'],
          ['tp-3', 'Merging sorted lists'],
        ],
      },
      {
        id: 'sliding-window',
        title: 'Sliding Window',
        lessons: [
          ['sw-1', 'Fixed windows'],
          ['sw-2', 'Growing and shrinking'],
          ['sw-3', 'Window plus hash map'],
        ],
      },
    ],
  },
]);

/** 30 units of 3 lessons over 4 courses (8, 8, 7, 7 units). IDs: `c1`..`c4`, `u01`..`u30`, `u01-1`..`u30-3`. */
export function thirtyUnitCatalog(): Catalog {
  const sizes = [8, 8, 7, 7];
  let n = 0;
  return catalogOf(
    'thirty',
    'Thirty units',
    sizes.map((size, c) => ({
      id: `c${c + 1}`,
      title: `Course ${c + 1}`,
      units: Array.from({ length: size }, () => {
        n += 1;
        const id = `u${String(n).padStart(2, '0')}`;
        return {
          id,
          title: `Unit ${n}`,
          lessons: [1, 2, 3].map((k) => [`${id}-${k}`, `Lesson ${n}.${k}`] as const),
        };
      }),
    })),
  );
}

/** The longest real-looking names the path should survive: long course and unit titles and a 64-character lesson title. */
export function longNameCatalog(): Catalog {
  return catalogOf('long', 'System Design Interview Preparation Path', [
    {
      id: 'sdf',
      title: 'System Design Fundamentals',
      units: [
        {
          id: 'partitioning',
          title: 'Partitioning and Consistent Hashing',
          lessons: [
            ['pa-1', 'Why one machine is never enough for a growing data set'],
            ['pa-2', 'Hash partitioning, range partitioning, and the hot key problem'],
            ['pa-3', 'Consistent hashing with virtual nodes (a 64 character lesson)'],
          ],
        },
        {
          id: 'replication',
          title: 'Replication, Leader Election, and Failover',
          lessons: [
            ['re-1', 'Leaders, followers, and replication lag explained slowly'],
            ['re-2', 'Quorum reads and writes'],
          ],
        },
      ],
    },
    {
      id: 'dda',
      title: 'Distributed Data Architecture and Consistency Models',
      units: [
        {
          id: 'transactions',
          title: 'Transactions Across Multiple Services and Databases',
          lessons: [
            ['tx-1', 'Two-phase commit and why people avoid it'],
            ['tx-2', 'Sagas, compensation, and idempotency keys for retries'],
            ['tx-3', 'Outbox pattern and change data capture pipelines'],
          ],
        },
      ],
    },
  ]);
}

/** A catalog with no courses at all. */
export function emptyCatalog(): Catalog {
  return catalogOf('empty', 'Nothing here yet', []);
}

/** The content API over a catalog, with no loaders. This is what `buildPathModel` takes as its content. */
export function fixtureContent(catalog: Catalog = FIXTURE_CATALOG): ContentApi {
  return createContentApi(catalog, EMPTY_LOADERS);
}

/** The local store's `lessons` view for events, over the catalog's lessons in path order. */
export function lessonsFixture(events: readonly WireEvent[], catalog: Catalog = FIXTURE_CATALOG) {
  const refs = fixtureContent(catalog)
    .lessonsInPathOrder()
    .map((l) => ({ course: l.courseId, unit: l.unitId, lesson: l.id }));
  return runView(lessonsView, events, { catalog: { lessons: refs } });
}

/** A `MasteryLookup` from a record. Lessons not in the record give null (unbuilt, or no mastery data). */
export function masteryFrom(levels: Record<string, { level: Level; due?: boolean }>): MasteryLookup {
  return (lessonId) => {
    const found = Object.hasOwn(levels, lessonId) ? levels[lessonId] : undefined;
    return found ? { level: found.level, due: found.due ?? false } : null;
  };
}

/** A hand-made unit for scene tests: lessons are `[id, state]` pairs, titled after their ID. */
export function makeUnit(
  lessons: readonly (readonly [id: string, state: BuildingState])[],
  opts: Partial<Pick<PathUnit, 'id' | 'courseId' | 'title' | 'index' | 'landmark' | 'here'>> = {},
): PathUnit {
  return {
    id: opts.id ?? 'unit-x',
    courseId: opts.courseId ?? 'ds',
    title: opts.title ?? 'Unit X',
    index: opts.index ?? 0,
    lessons: lessons.map(([id, state]) => ({ id, title: `Title of ${id}`, state })),
    built: lessons.filter(([, s]) => s.kind === 'built').length,
    landmark: opts.landmark ?? null,
    here: opts.here ?? false,
  };
}

/** Freezes an object and everything inside it. */
export function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const inner of Object.values(value)) deepFreeze(inner);
  }
  return value;
}
