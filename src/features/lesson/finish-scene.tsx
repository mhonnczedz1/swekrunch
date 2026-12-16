'use client';
import { createContext, useContext, useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { VoxelScene, useDocumentTheme } from '@/engine/react';
import type { VoxelSceneHandle } from '@/engine/react';
import { content as realContent } from '@/content';
import { buildPathModel, islandScene, noMastery } from '@/features/path';
import type { PathContent } from '@/features/path';
import { SWEK_ID, finishPose, playLanding } from '@/features/swek';
import { motion, useReducedMotion } from '@/ui';
import { useLessonIO } from './io';
import { FLOOR_STAGGER, RISE_DISTANCE } from './lesson-motion';
import styles from './finish-scene.module.css';
import type { LessonsView } from '@/store/views/lessons';

const ContentContext = createContext<PathContent>(realContent);

/** Lets the lab and tests draw the island from their own catalog. The app uses the real one. */
export function FinishContentProvider(props: { content: PathContent; children?: ReactNode }) {
  return <ContentContext.Provider value={props.content}>{props.children}</ContentContext.Provider>;
}

/** Where the arrival (spring first reaches target) and the impact (the squash) are, as shares of their presets. */
const ARRIVE = 0.5;
const IMPACT = 0.55;

/** The finish sequence's clock for the scene: when Swek starts to land, and when the text may start. In ms. */
export function finishTimeline(floors: number, reduced: boolean, practice: boolean): { swekAt: number; impact: number } {
  if (practice) return { swekAt: 0, impact: 0 };
  if (reduced) return { swekAt: motion.duration.quick, impact: 2 * motion.duration.quick };
  const swekAt = Math.max(0, floors - 1) * FLOOR_STAGGER + ARRIVE * motion.duration.slow;
  return { swekAt, impact: swekAt + IMPACT * motion.duration.base };
}

const EMPTY_VIEW: LessonsView = { lessons: {}, units: {}, courses: {}, upNext: null };

function withBuilt(view: LessonsView | undefined, ref: { course: string; unit: string; lesson: string }): LessonsView {
  const base = view ?? EMPTY_VIEW;
  const had = Object.hasOwn(base.lessons, ref.lesson) ? base.lessons[ref.lesson] : undefined;
  const lesson = had
    ? { ...had, status: 'built' as const }
    : { ...ref, status: 'built' as const, builtBy: null, builtAt: null, lastStepId: null, stepsSeen: [], lastTouchedAt: null };
  return { ...base, lessons: { ...base.lessons, [ref.lesson]: lesson } };
}

/** The unit's island, drawn with this lesson counted as built. Rises and lands Swek unless this is Practice. */
export function FinishScene(props: {
  courseId: string;
  unitId: string;
  lessonId: string;
  practice?: boolean;
  /** Called once as the scene mounts, before the parent's own layout effects, with when the text may start (ms). */
  onPlan?: (impactMs: number) => void;
}) {
  const { courseId, unitId, lessonId, practice = false, onPlan } = props;
  const catalog = useContext(ContentContext);
  const view = useLessonIO().useView('lessons');
  const theme = useDocumentTheme();
  const handle = useRef<VoxelSceneHandle>(null);
  const reducedNow = useReducedMotion();

  const found = useMemo(() => {
    const model = buildPathModel(catalog, {
      lessons: withBuilt(view, { course: courseId, unit: unitId, lesson: lessonId }),
      mastery: noMastery,
    });
    const unit = model.units.find((u) => u.id === unitId);
    if (!unit || !unit.lessons.some((l) => l.id === lessonId)) return null;
    return { title: unit.title, pose: finishPose(islandScene(unit, theme, { u: 40, pad: 0.4 }), lessonId) };
  }, [catalog, view, courseId, unitId, lessonId, theme]);
  const pose = found?.pose ?? null;
  const floors = pose?.riseIds.length ?? 0;

  useLayoutEffect(() => {
    const reduced = reducedNow;
    const timeline = pose ? finishTimeline(floors, reduced, practice) : { swekAt: 0, impact: 0 };
    onPlan?.(timeline.impact);
    const stage = handle.current;
    if (!pose || !stage) return;
    if (practice) {
      stage.placeActor(SWEK_ID, pose.at);
      return;
    }
    void stage.riseIn(pose.riseIds, {
      durationMs: motion.duration.slow,
      staggerMs: FLOOR_STAGGER,
      easing: motion.easing.spring,
      fadeMs: motion.duration.quick,
      distance: RISE_DISTANCE,
      reducedMotion: reduced,
    });
    const timer = setTimeout(() => {
      void playLanding(stage, pose, { durationMs: motion.duration.base, reducedMotion: reduced });
    }, timeline.swekAt);
    return () => clearTimeout(timer);
    // The sequence plays once per scene; a later view update must not replay it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pose?.unitId, pose?.lessonId, practice]);

  if (!found || !pose) {
    return <div data-lesson={lessonId} aria-hidden="true" data-seam="finish-scene" style={{ width: 360, maxWidth: '100%', height: 220 }} />;
  }
  return (
    <VoxelScene
      ref={handle}
      scene={pose.scene}
      theme={theme}
      className={styles.scene}
      label={practice ? `${found.title} island` : `${found.title} island with the new building`}
    />
  );
}
