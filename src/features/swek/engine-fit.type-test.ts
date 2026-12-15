// Compile-time checks only (run by `npm run typecheck`): the engine's handle and scenes fit Swek's types.
import type { Scene } from '@/engine';
import type { VoxelSceneHandle } from '@/engine/react';
import type { IslandScene } from '@/features/path';
import { feedbackScene, finishPose } from './poses';
import type { SwekStage } from './stage';

declare const island: IslandScene;

export const stage: SwekStage = {} as VoxelSceneHandle;
export const feedback: Scene = feedbackScene('right');
export const finish: Scene = finishPose(island, 'x').scene;
