'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { Catalog } from '@/content/types';
import type { LessonStatus, LessonsView } from '@/store/views/lessons';
import { buildPathModel } from '../model';
import type { Level, MasteryLookup } from '../model';
import { PathHome } from '../path-home';
import { emptyCatalog, FIXTURE_CATALOG, fixtureContent, longNameCatalog, thirtyUnitCatalog } from '../testing/fixtures';

export type LabFixture = 'states' | 'thirty' | 'long' | 'empty';

interface Fixture {
  catalog: Catalog;
  status: (lessonId: string) => LessonStatus;
  mastery: MasteryLookup;
}

const none: MasteryLookup = () => null;

/** Every building state across the units. `ds` is complete (raised landmark), `cp` has the in-progress lesson. */
const STATES: Fixture = {
  catalog: FIXTURE_CATALOG,
  status: (id) => {
    if (id === 'tp-2') return 'in-progress';
    if (id.startsWith('tp-') || id.startsWith('sw-')) return id === 'tp-1' ? 'built' : 'not-started';
    return 'built';
  },
  mastery: (id) => {
    const levels: Record<string, { level: Level; due: boolean }> = {
      'arr-2': { level: 2, due: true },
      'arr-3': { level: 3, due: false },
      'hm-1': { level: 3, due: true },
      'hm-2': { level: 2, due: false },
    };
    return Object.hasOwn(levels, id) ? levels[id]! : null;
  },
};

function fixtureOf(name: LabFixture): Fixture {
  switch (name) {
    case 'states':
      return STATES;
    case 'thirty':
      // The first 13 units (39 lessons) are built, so the suggested unit sits in the middle of the column.
      return {
        catalog: thirtyUnitCatalog(),
        status: (id) => (Number(id.slice(1, 3)) <= 13 ? 'built' : 'not-started'),
        mastery: none,
      };
    case 'long':
      return { catalog: longNameCatalog(), status: (id) => (id === 'pa-1' ? 'in-progress' : 'not-started'), mastery: none };
    case 'empty':
      return { catalog: emptyCatalog(), status: () => 'not-started', mastery: none };
  }
}

/** The `lessons` view as the store would give it, built straight from a status function (no events, no store). */
function lessonsViewOf(content: ReturnType<typeof fixtureContent>, status: Fixture['status']): LessonsView {
  const ordered = content.lessonsInPathOrder();
  const lessons: LessonsView['lessons'] = {};
  for (const l of ordered) {
    lessons[l.id] = {
      course: l.courseId,
      unit: l.unitId,
      lesson: l.id,
      status: status(l.id),
      builtBy: null,
      builtAt: null,
      lastStepId: null,
      stepsSeen: [],
      lastTouchedAt: null,
    };
  }
  const resume = ordered.find((l) => lessons[l.id]!.status === 'in-progress');
  const fresh = ordered.find((l) => lessons[l.id]!.status === 'not-started');
  const upNext = resume
    ? { lesson: resume.id, reason: 'resume' as const }
    : fresh
      ? { lesson: fresh.id, reason: 'next' as const }
      : null;
  return { lessons, units: {}, courses: {}, upNext };
}

export interface PathLabProps {
  fixture: LabFixture;
}

/** The path home from fixtures, never the store. Clicking a building writes its lesson ID to `data-selected`. */
export function PathLab({ fixture }: PathLabProps): ReactElement {
  const [selected, setSelected] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  // Tests wait for this: set on the element itself once hydrated, so no state update is needed.
  useEffect(() => {
    rootRef.current?.setAttribute('data-ready', 'true');
  }, []);
  const model = useMemo(() => {
    const f = fixtureOf(fixture);
    const content = fixtureContent(f.catalog);
    return buildPathModel(content, { lessons: lessonsViewOf(content, f.status), mastery: f.mastery });
  }, [fixture]);
  return (
    <div ref={rootRef} data-path-lab data-fixture={fixture} data-selected={selected}>
      <PathHome model={model} onSelectLesson={(id) => setSelected(id)} />
    </div>
  );
}
