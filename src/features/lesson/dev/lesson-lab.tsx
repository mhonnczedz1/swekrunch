'use client';

import { useState, useSyncExternalStore } from 'react';
import { FinishContentProvider } from '../finish-scene';
import { LessonIOProvider } from '../io';
import { createMemoryIO } from '../memory-io';
import { LessonPlayer } from '../player';
import { FIXTURE_PATH_CONTENT } from '../testing/fixture-content';
import { FIXTURE_FIGURES } from '../testing/fixture-figures';
import { FIXTURE_LESSON, FIXTURE_LESSON_CATALOG, FIXTURE_UNIT } from '../testing/fixture-lesson';

const PERSIST_KEY = 'swk-lesson-lab';
const BACK_HREF = '/dev/lesson';

type MemoryIO = ReturnType<typeof createMemoryIO>;

/** Re-renders with the memory store (its view changes on every append) and shows the event log. */
function Lab({ io }: { io: MemoryIO }) {
  io.useView('lessons');
  return (
    <div data-lesson-lab="" data-hydrated="true" data-events={JSON.stringify(io.events())}>
      <LessonIOProvider io={io}>
        <FinishContentProvider content={FIXTURE_PATH_CONTENT}>
          <LessonPlayer lesson={FIXTURE_LESSON} figures={FIXTURE_FIGURES} unit={FIXTURE_UNIT} backHref={BACK_HREF} onExit={() => {}} />
        </FinishContentProvider>
      </LessonIOProvider>
    </div>
  );
}

function makeIO(): MemoryIO {
  if (new URLSearchParams(window.location.search).get('reset') === '1') {
    try {
      sessionStorage.removeItem(PERSIST_KEY);
    } catch {
      // storage unavailable: nothing to clear
    }
  }
  return createMemoryIO({ catalog: FIXTURE_LESSON_CATALOG, persistKey: PERSIST_KEY });
}

function Booted() {
  const [io] = useState(makeIO);
  return <Lab io={io} />;
}

/**
 * Dev-only lab at /dev/lesson for the Playwright suite. It runs the lesson player over the fixture
 * lesson with an in-memory store kept in sessionStorage, so a reload resumes. `?reset=1` clears it.
 */
export function LessonLab() {
  // False on the server and during hydration, true after. The store reads sessionStorage, so it is
  // made only once this is true.
  const hydrated = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
  return hydrated ? <Booted /> : <div data-lesson-lab="" data-hydrated="false" />;
}
