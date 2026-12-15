// Type-only checks (run by `tsc`): island scene data fits the engine's `Item` and `Scene`.
import type { Item, Scene } from '@/engine';
import type { IslandBlock, IslandItem, IslandScene } from './island-scene';

export const item: Item = {} as IslandItem;
export const scene: Scene = {} as IslandScene['scene'];

// 'stair' is not an island block.
// @ts-expect-error stair is not an island block
export const stair: IslandBlock = 'stair';
