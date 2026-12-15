// Swek's fixed poses: the feedback dialog art and the finish-screen landing. Pure.
import type { IslandScene, Vec3 } from '@/features/path';
import { SWEK_ID } from './stage';
import type { MoveOutcome, SwekStage } from './stage';

export type FeedbackOutcome = 'right' | 'wrong';
export interface PoseItem {
  x: number;
  y: number;
  z: number;
  t: 'learned' | 'lot' | 'robot';
}

export const FEEDBACK_U = 26;
export const FEEDBACK_PAD = 0.25;
export const LAND_DROP = 1.5;

export function feedbackScene(outcome: FeedbackOutcome): { items: PoseItem[]; u: number; pad: number } {
  return {
    items: [
      { x: 0, y: 0, z: 0, t: outcome === 'right' ? 'learned' : 'lot' },
      { x: 0, y: 0, z: 1, t: 'robot' },
    ],
    u: FEEDBACK_U,
    pad: FEEDBACK_PAD,
  };
}

export interface FinishPose {
  unitId: string;
  lessonId: string;
  scene: IslandScene['scene'];
  at: Vec3;
  from: Vec3;
  riseIds: string[];
}

export function finishPose(island: IslandScene, lessonId: string): FinishPose {
  const building = island.buildings.find((b) => b.lessonId === lessonId);
  if (!building) throw new Error(`Lesson "${lessonId}" is not on unit "${island.unitId}"`);
  const at = building.top;
  return {
    unitId: island.unitId,
    lessonId,
    scene: island.scene,
    at,
    from: [at[0], at[1], at[2] + LAND_DROP],
    riseIds: [...building.floorIds],
  };
}

export function playLanding(
  stage: SwekStage,
  pose: Pick<FinishPose, 'at' | 'from'>,
  opts: { durationMs: number; reducedMotion: boolean; id?: string },
): Promise<MoveOutcome> {
  const id = opts.id ?? SWEK_ID;
  if (opts.reducedMotion) {
    stage.placeActor(id, pose.at);
    return Promise.resolve('done');
  }
  stage.placeActor(id, pose.from);
  return stage.moveActor(id, pose.at, { durationMs: opts.durationMs, height: 0, reducedMotion: false });
}
