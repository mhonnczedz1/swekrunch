'use client';

import { useEffect, useMemo, useRef } from 'react';
import type { ReactElement } from 'react';
import { VoxelBackdrop } from '@/engine/react';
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
}

export function PathHome({ model, onSelectLesson }: PathHomeProps): ReactElement {
  const theme = useDocumentTheme();
  const columnRef = useRef<HTMLDivElement>(null);
  const scenes = useMemo(
    () => model.units.map((u) => islandScene(u, theme)),
    [model.units, theme],
  );

  useEffect(() => {
    const column = columnRef.current;
    if (savedScroll !== null) {
      window.scrollTo(0, savedScroll);
    } else if (column) {
      const target =
        column.querySelector<HTMLElement>('[data-here="true"]') ??
        column.querySelector<HTMLElement>('section[data-unit]:last-of-type');
      target?.scrollIntoView({ block: 'center' });
    }
    return () => {
      savedScroll = window.scrollY;
    };
    // Centering runs once per mount, not on every model change.
  }, []);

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
              />,
            ];
          }),
        )}
      </div>
    </div>
  );
}
