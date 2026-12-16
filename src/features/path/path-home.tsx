'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { ReactElement } from 'react';
import { VoxelBackdrop } from '@/engine/react';
import { swekSpot, useSwekOnIsland } from '@/features/swek';
import { useDocumentTheme } from '@/shell/use-document-theme';
import { Island } from './island';
import type { IslandProps } from './island';
import { islandScene } from './island-scene';
import { bannerLines } from './labels';
import type { PathModel } from './model';
import styles from './path-home.module.css';

const ZIG = [0, 1, 0, -1] as const;

/** The last scroll position, kept for this page session only (no storage). A reload centers again. */
let savedScroll: number | null = null;

/** Test hook: forgets the saved scroll position. */
export function resetPathScroll(): void {
  savedScroll = null;
}

export interface PathHomeProps {
  model: PathModel;
  onSelectLesson?: IslandProps['onSelectLesson'];
  openLessonId?: string | null;
  popover?: IslandProps['popover'];
  /** Keeps the popover mounted at this lesson while it closes (see `IslandProps`). */
  popoverLessonId?: string | null;
}

export function PathHome({ model, onSelectLesson, openLessonId = null, popover, popoverLessonId }: PathHomeProps): ReactElement {
  const theme = useDocumentTheme();
  const columnRef = useRef<HTMLDivElement>(null);
  const scenes = useMemo(
    () => model.units.map((u) => islandScene(u, theme)),
    [model.units, theme],
  );

  const spot = useMemo(() => swekSpot(model, scenes), [model, scenes]);
  const swek = useSwekOnIsland(spot);

  // Set once the page has been centered or restored, so a model that arrives late is still centered, and only once.
  const placed = useRef(false);
  const count = model.units.length;

  useEffect(() => {
    if (count === 0) return;
    const column = columnRef.current;
    if (!placed.current) {
      if (savedScroll !== null) {
        window.scrollTo(0, savedScroll);
        placed.current = true;
      } else if (column) {
        const target =
          column.querySelector<HTMLElement>('[data-here="true"]') ??
          column.querySelector<HTMLElement>('section[data-unit]:last-of-type');
        target?.scrollIntoView({ block: 'center' });
        placed.current = Boolean(target);
      }
    }
    return () => {
      // Save only after the page was placed and has scrolled. StrictMode's simulated unmount runs this
      // cleanup before anything scrolled (scrollY is 0), so it saves nothing; a real unmount saves the position.
      if (placed.current && window.scrollY > 0) savedScroll = window.scrollY;
    };
  }, [count]);

  return (
    <div className={styles.page}>
      <VoxelBackdrop theme={theme} seed={3} moon className={styles.backdrop} />
      <div className={styles.isles} ref={columnRef}>
        {model.courses.flatMap((course) =>
          course.units.map((unit, i) => {
            const lines = bannerLines(course);
            return [
              i === 0 ? (
                <div key={`banner:${course.id}`} role="group" aria-label={course.title} className={styles.banner}>
                  <span>{lines[0]}</span>
                  <b>{lines[1]}</b>
                  <span>{lines[2]}</span>
                </div>
              ) : (
                <div key={`link:${unit.id}`} data-link aria-hidden="true" className={styles.link} />
              ),
              <Island
                key={`unit:${unit.id}`}
                unit={unit}
                island={scenes[unit.index]!}
                theme={theme}
                zig={ZIG[unit.index % 4]}
                onSelectLesson={onSelectLesson}
                openLessonId={openLessonId}
                popoverLessonId={popoverLessonId}
                popover={popover}
                {...(spot?.unitId === unit.id
                  ? { actors: swek.actors, sceneRef: swek.sceneRef, sectionRef: swek.sectionRef }
                  : {})}
              />,
            ];
          }),
        )}
      </div>
    </div>
  );
}
