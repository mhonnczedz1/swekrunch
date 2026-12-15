import type { Ref, RefObject } from 'react';
import type { RenderLayers, Scene, ThemeName, Vec3 } from '../core/types.ts';

/** An actor drawn with `robot()` in the scene's theme. */
export interface ActorSpec {
  id: string;
  at: Vec3;
}
export interface ActorPose {
  /** 1 = standing. */
  squash?: number;
}
export interface MoveOptions {
  /** A design-system motion token. */
  durationMs: number;
  /** Arc height in blocks. Default `hopHeight(from, to)`. 0 is a straight line. */
  height?: number;
  /** Default `referenceSquash`. */
  squash?: (t: number) => number;
  /** Default linear, as in the mockups. */
  easing?: (t: number) => number;
  /** Default: `matchMedia('(prefers-reduced-motion: reduce)')` at call time. */
  reducedMotion?: boolean;
}
export type MoveOutcome = 'done' | 'interrupted';
export interface RiseInOptions {
  /** Design-system motion tokens. */
  durationMs: number;
  staggerMs: number;
  easing: string;
  fadeMs: number;
  /** In the svg's user units. Default `u` (one block) until the motion pass follows the design-system `rise` preset. */
  distance?: number;
  reducedMotion?: boolean;
}
export interface LazyOptions {
  root?: RefObject<Element | null>;
  rootMargin?: string;
}
export interface VoxelSceneHandle {
  placeActor(id: string, at: Vec3, pose?: ActorPose): void;
  moveActor(id: string, to: Vec3, opts: MoveOptions): Promise<MoveOutcome>;
  getActor(id: string): Vec3 | undefined;
  riseIn(ids: readonly string[], opts: RiseInOptions): Promise<void>;
}
export interface VoxelSceneProps {
  scene: Scene;
  theme: ThemeName;
  layers?: RenderLayers;
  actors?: readonly ActorSpec[];
  /** Accepted, not yet used (viewport culling comes later). Default false. */
  lazy?: boolean | LazyOptions;
  /** Sets `role="img"` and `aria-label`. Without it the svg is `aria-hidden`. */
  label?: string;
  className?: string;
  ref?: Ref<VoxelSceneHandle>;
}
