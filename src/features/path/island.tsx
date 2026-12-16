'use client';

import { Fragment, useMemo } from 'react';
import type { CSSProperties, ReactElement, ReactNode, Ref } from 'react';
import { cullHidden, project } from '@/engine';
import type { RenderLayers } from '@/engine';
import { VoxelScene, useVoxelRender } from '@/engine/react';
import type { ActorSpec, VoxelSceneHandle } from '@/engine/react';
import { hitBox } from './hit-box';
import type { IslandScene } from './island-scene';
import { buildingLabel, unitCaption } from './labels';
import type { PathUnit } from './model';
import styles from './path-home.module.css';

export interface IslandProps {
  unit: PathUnit;
  island: IslandScene;
  theme: 'light' | 'dark';
  /** The popover opens from this (popovers-and-navigation). */
  onSelectLesson?: (lessonId: string, anchor: HTMLButtonElement) => void;
  sceneRef?: Ref<VoxelSceneHandle>;
  /** Zigzag offset step (-1, 0, or 1), set as `--zig` for the CSS translate. */
  zig?: number;
  /** The lesson whose popover is open: its button gets `aria-expanded="true"` and the section `data-open`. */
  openLessonId?: string | null;
  /** Rendered right after the button of `popoverLessonId` (else `openLessonId`), so Tab continues in path order. */
  popover?: ReactNode;
  /** Keeps `popover` mounted at this lesson while it closes, so focus can return to the building. */
  popoverLessonId?: string | null;
  /** Actors on the scene (Swek stands on the suggested building), passed to `VoxelScene`. */
  actors?: readonly ActorSpec[];
  /** Set on the `<section>`, so Swek can tell when the island is drawn. */
  sectionRef?: Ref<HTMLElement>;
}

/** The pitch between buildings, in scene units: 0.866 * u (see the islands Decisions). */
const PITCH = 0.866;

/** A bigger, brighter lamp on the dark planned landmark's flag, so it reads at 360px. */
export function lampLayers(island: IslandScene, theme: 'light' | 'dark'): RenderLayers | undefined {
  if (theme !== 'dark' || island.landmark?.state !== 'planned') return undefined;
  const flag = island.scene.items.find((it) => it.id === `lm:${island.landmark!.courseId}:flag`);
  if (!flag) return undefined;
  return {
    over: (u, track) => {
      const [x, y] = project(flag.x + 0.5, flag.y + 0.5, flag.z + 1.1, u);
      track([[x, y - u * 0.8]]); // grow the viewBox so the glow cannot clip
      return (
        `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(u * 0.95).toFixed(2)}" fill="url(#lampGlow)"/>` +
        `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${(u * 0.22).toFixed(2)}" style="fill: var(--accent-text)" filter="url(#glowAmber)"/>`
      );
    },
  };
}

const stateOf = (lesson: PathUnit['lessons'][number]): string =>
  lesson.state.kind === 'built' && lesson.state.due ? 'due' : lesson.state.kind;

export function Island({
  unit,
  island,
  theme,
  onSelectLesson,
  sceneRef,
  zig,
  openLessonId = null,
  popover,
  popoverLessonId,
  actors,
  sectionRef,
}: IslandProps): ReactElement {
  const scene = useMemo(
    () => ({ ...island.scene, items: cullHidden(island.scene.items) }),
    [island.scene],
  );
  const layers = useMemo(() => lampLayers(island, theme), [island, theme]);
  const { viewBox } = useVoxelRender(scene, theme, layers);
  const hasOpen = openLessonId !== null && unit.lessons.some((l) => l.id === openLessonId);
  const slotId = popoverLessonId ?? openLessonId;
  const widthPct = ((PITCH * island.scene.u) / viewBox.w) * 100;

  return (
    <section
      ref={sectionRef}
      className={styles.island}
      data-unit={unit.id}
      data-here={unit.here ? 'true' : undefined}
      data-open={hasOpen ? 'true' : undefined}
      aria-label={`Unit ${unit.title}`}
      style={zig === undefined ? undefined : ({ '--zig': zig } as CSSProperties)}
    >
      <div className={styles.wrap} data-wrap style={{ aspectRatio: `${viewBox.w} / ${viewBox.h}` }}>
        <VoxelScene scene={scene} theme={theme} layers={layers} lazy actors={actors} ref={sceneRef} className={styles.svg} />
        {island.buildings.map((b, i) => {
          const lesson = unit.lessons[i]!;
          const { leftPct, topPct } = hitBox(b.top, viewBox, island.scene.u);
          return (
            <Fragment key={lesson.id}>
              <button
                type="button"
                className={styles.hit}
                data-lesson={lesson.id}
                data-state={stateOf(lesson)}
                aria-label={buildingLabel(lesson)}
                aria-haspopup="dialog"
                aria-expanded={lesson.id === openLessonId}
                style={{ left: `${leftPct}%`, top: `${topPct}%`, width: `${widthPct}%` }}
                onClick={(e) => onSelectLesson?.(lesson.id, e.currentTarget)}
              />
              {lesson.id === slotId ? popover : null}
            </Fragment>
          );
        })}
      </div>
      <p className={styles.label}>
        {unit.title}
        <small>{unitCaption(unit)}</small>
      </p>
    </section>
  );
}
