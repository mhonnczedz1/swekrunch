export type {
  DimensionLabels, FaceMap, FaceMaps, Item, ItemType, Point, RenderLayers, RenderResult, RobotColors, Rng,
  Scene, Special, SpecialKey, Style, StyleKey, Tag, TagStyle, Texture, Theme, ThemeName, Tracker, Vec3, ViewBox,
} from './core/types.ts';
export { SPECIAL_KEYS, STYLE_KEYS } from './core/types.ts';
export { dot, edge, faceMaps, fmt, line, points, project, quad, wave } from './core/project.ts';
export { rng } from './core/rng.ts';
export { ACTOR_BIAS, actorKey, actorSlot, depthKey, sortByDepth } from './core/depth.ts';
export { robot } from './core/robot.ts';
export { cachedRender, escapeXml, render } from './core/render.ts';
export { DEFS_ID, DEFS_SVG, toSvgString } from './core/svg.ts';
export { DARK, LIGHT, THEMES } from './themes/index.ts';
export { sky, skyline } from './backdrop/sky.ts';
export { cullHidden } from './core/cull.ts';
export { toElementPoint } from './core/geometry.ts';
export { footY, hopHeight, hopPoint, referenceSquash, squashTransform } from './core/hop.ts';
