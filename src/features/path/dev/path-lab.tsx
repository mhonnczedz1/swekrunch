'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import type { Catalog, ContentApi } from '@/content';
import { EMPTY_FACTS } from '@/features/nav';
import type { NavFacts } from '@/features/nav';
import { FULL_FACTS, LONG_FACTS, MVP_FACTS } from '@/features/nav/testing/facts';
import type { ViewResult } from '@/store';
import type { LessonStatus, LessonsView } from '@/store/views/lessons';
import { buildPathModel } from '../model';
import type { Level, MasteryLookup } from '../model';
import { PathHomeScreen } from '../path-home-screen';
import type { LessonStep, StepsLookup } from '../steps';
import { emptyCatalog, FIXTURE_CATALOG, fixtureContent, longNameCatalog, thirtyUnitCatalog } from '../testing/fixtures';

export type LabState = 'not-started' | 'in-progress' | 'built' | 'due';

export type LabFixture = 'states' | 'thirty' | 'long' | 'empty' | 'built';

export type LabFacts = 'empty' | 'mvp' | 'full' | 'long';
const FACTS: Record<LabFacts, NavFacts> = { empty: EMPTY_FACTS, mvp: MVP_FACTS, full: FULL_FACTS, long: LONG_FACTS };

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
    case 'built':
      // Every lesson is built: nothing is in progress or up next, so there is no Resume bar.
      return { catalog: FIXTURE_CATALOG, status: () => 'built', mastery: none };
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
      lastStepId: status(l.id) === 'in-progress' ? 's6' : null,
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
  /** The nav facts the phone header reads. Default `empty`. */
  facts?: LabFacts;
  /** `live=1`: exposes `window.__pathLab` to change a lesson's state or remove it (tests only). */
  live?: boolean;
}

declare global {
  interface Window {
    __pathLab?: { setState(lessonId: string, state: LabState): void; remove(lessonId: string): void };
  }
}

/** Nine steps for every lesson, created once so the lookup has a stable identity. */
const LAB_STEPS_LIST: readonly LessonStep[] = Array.from({ length: 9 }, (_, i): LessonStep => ({ id: `s${i + 1}`, kind: 'explain' }));
const LAB_STEPS: StepsLookup = () => Promise.resolve(LAB_STEPS_LIST);
const LAB_TODAY = '2026-01-02';
/** Every built lesson is next due three days from the lab's `today`. */
const LAB_NEXT_REVIEW = () => '2026-01-05';

const LONG_SUMMARY =
  'Covers how a very long lesson summary wraps inside the popover without leaving the viewport, even at two hundred percent text size.';

/** The fixture's content, with a one-line summary for every lesson so the not-started popover has a body. */
function labContent(catalog: Catalog, long: boolean): Pick<ContentApi, 'getLesson' | 'catalog'> {
  const content = fixtureContent(catalog);
  return {
    catalog: content.catalog,
    getLesson: (id) => {
      const lesson = content.getLesson(id);
      return lesson && { ...lesson, summary: long ? LONG_SUMMARY : `Covers ${lesson.title.toLowerCase()}, with one worked example.` };
    },
  };
}

function withoutLessons(catalog: Catalog, removed: readonly string[]): Catalog {
  if (removed.length === 0) return catalog;
  const gone = new Set(removed);
  return {
    ...catalog,
    lessons: catalog.lessons.filter((l) => !gone.has(l.id)),
    units: catalog.units.map((u) => ({ ...u, lessons: u.lessons.filter((id) => !gone.has(id)) })),
  };
}

/** The path home from fixtures, never the store. Clicking a building writes its lesson ID to `data-selected`. */
export function PathLab({ fixture, facts = 'empty', live = false }: PathLabProps): ReactElement {
  const [selected, setSelected] = useState('');
  const [overrides, setOverrides] = useState<Readonly<Record<string, LabState>>>({});
  const [removed, setRemoved] = useState<readonly string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  // Tests wait for this: set on the element itself once hydrated, so no state update is needed.
  useEffect(() => {
    rootRef.current?.setAttribute('data-ready', 'true');
  }, []);
  useEffect(() => {
    if (!live) return;
    window.__pathLab = {
      setState: (id: string, state: LabState) => setOverrides((o) => ({ ...o, [id]: state })),
      remove: (id: string) => setRemoved((r) => [...r, id]),
    };
    return () => {
      delete window.__pathLab;
    };
  }, [live]);
  const { model, lessons, content } = useMemo(() => {
    const base = fixtureOf(fixture);
    const catalog = withoutLessons(base.catalog, removed);
    const fc = fixtureContent(catalog);
    const status: Fixture['status'] = (id) => {
      const o = Object.hasOwn(overrides, id) ? overrides[id] : undefined;
      return o === undefined ? base.status(id) : o === 'due' ? 'built' : o;
    };
    const mastery: MasteryLookup = (id) => {
      const o = Object.hasOwn(overrides, id) ? overrides[id] : undefined;
      if (o === 'built') return { level: 1, due: false };
      if (o === 'due') return { level: 2, due: true };
      return base.mastery(id);
    };
    const view = lessonsViewOf(fc, status);
    return {
      model: buildPathModel(fc, { lessons: view, mastery }),
      lessons: view as unknown as ViewResult<'lessons'>,
      content: labContent(catalog, fixture === 'long'),
    };
  }, [fixture, overrides, removed]);
  // The path and the review card read one due set: `full` and `long` swap in the lab model's due lessons.
  const navFacts = useMemo<NavFacts>(() => {
    if (facts !== 'full' && facts !== 'long') return FACTS[facts];
    const due = model.units.flatMap((u) => u.lessons.filter((l) => l.state.kind === 'built' && l.state.due).map((l) => l.id));
    return { ...FACTS[facts], reviewDue: { lessons: due } };
  }, [facts, model]);
  return (
    <div ref={rootRef} data-path-lab data-fixture={fixture} data-selected={selected}>
      <PathHomeScreen
        model={model}
        lessons={lessons}
        content={content}
        steps={LAB_STEPS}
        nextReview={LAB_NEXT_REVIEW}
        today={LAB_TODAY}
        facts={navFacts}
        heading
        onSelectLesson={(id) => setSelected(id)}
      />
    </div>
  );
}
