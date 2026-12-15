import { useMemo } from 'react';
import { cachedRender } from '../core/render.ts';
import { THEMES } from '../themes/index.ts';
import type { RenderLayers, RenderResult, Scene, ThemeName } from '../core/types.ts';

/** `cachedRender` for a scene, shared with `VoxelScene` so a page that needs the viewBox doesn't render twice. */
export function useVoxelRender(scene: Scene, theme: ThemeName, layers?: RenderLayers): RenderResult {
  return useMemo(() => cachedRender(scene, THEMES[theme], layers), [scene, theme, layers]);
}
