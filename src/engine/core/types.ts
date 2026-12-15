export type Vec3 = readonly [x: number, y: number, z: number];
export type Point = readonly [x: number, y: number];
export type Rng = () => number;
export type Tracker = (pts: readonly Point[]) => void;
export type FaceMap = (s: number, t: number) => Point;
export interface FaceMaps {
  top: FaceMap;
  left: FaceMap;
  right: FaceMap;
}
export type ThemeName = 'light' | 'dark';

export const STYLE_KEYS = [
  'base', 'locked', 'rust', 'bush', 'learned', 'current', 'ghost', 'mastered', 'fading',
  'lot', 'floor', 'roof', 'roofM', 'build', 'road', 'park', 'cliff',
] as const;
export const SPECIAL_KEYS = ['flag', 'slamp', 'lamp'] as const;
export type StyleKey = (typeof STYLE_KEYS)[number];
export type SpecialKey = (typeof SPECIAL_KEYS)[number];
export type ItemType = StyleKey | SpecialKey | 'robot';

export interface Item {
  x: number;
  y: number;
  z: number;
  t: ItemType;
  id?: string;
  dir?: 'x' | 'y' | '';
  sprout?: boolean;
}

export type Texture = (m: FaceMaps, r: Rng, u: number, it: Item) => string;
export interface Style {
  top: string;
  left: string;
  right: string;
  stroke?: string;
  sw?: number;
  dash?: string;
  op?: number;
  tex?: Texture;
  texUnder?: Texture;
}
export type Special = (it: Item, u: number, track: Tracker) => string;
export interface RobotColors {
  top: string;
  left: string;
  right: string;
  stroke: string;
  visor: string;
  eye: string;
  ridge: string;
  ant: string;
  glow?: boolean;
}
export interface TagStyle {
  cw: number;
  draw(tx: number, ty: number, ly: number, w: number, text: string): string;
}
export interface DimensionLabels {
  along: string;
  across: string;
}
export interface Theme {
  name: ThemeName;
  styles: Record<StyleKey, Style>;
  special: Record<SpecialKey, Special>;
  robot: RobotColors;
  tag: TagStyle;
  decor(into: Item[], free: (x: number, y: number) => boolean): void;
  under(u: number): string;
  over(u: number, track: Tracker, dimensions?: DimensionLabels): string;
}
export interface Tag {
  x: number;
  y: number;
  z: number;
  text: string;
}
export interface Scene {
  items: readonly Item[];
  u: number;
  /** Default 0.5. */
  pad?: number;
  tags?: readonly Tag[];
  bounds?: readonly Vec3[];
}
export interface RenderLayers {
  under?: (u: number) => string;
  over?: (u: number, track: Tracker) => string;
}
export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface RenderResult {
  viewBox: ViewBox;
  viewBoxAttr: string;
  markup: string;
  keys: readonly number[];
}
