// The slice of the engine's scene handle that Swek uses. Pure types: no DOM, no engine.
import type { Vec3 } from '@/features/path';

export const SWEK_ID = 'swek';

export type MoveOutcome = 'done' | 'interrupted';

export interface StageMoveOptions {
  durationMs: number;
  height?: number;
  reducedMotion?: boolean;
}

/** A subset of the engine's `VoxelSceneHandle`, so a handle can be passed wherever a `SwekStage` is wanted. */
export interface SwekStage {
  placeActor(id: string, at: Vec3, pose?: { squash?: number }): void;
  moveActor(id: string, to: Vec3, opts: StageMoveOptions): Promise<MoveOutcome>;
}
