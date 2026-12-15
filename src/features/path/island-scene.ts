// One unit as engine-shaped scene data. Pure: no DOM, no engine.
import type { LandmarkState, PathUnit } from './model';

export type Vec3 = readonly [x: number, y: number, z: number];
export type IslandBlock =
  | 'cliff' | 'base' | 'park' | 'lot' | 'locked' | 'rust'
  | 'build' | 'floor' | 'roof' | 'roofM' | 'fading' | 'flag';
export interface IslandItem {
  x: number;
  y: number;
  z: number;
  t: IslandBlock;
  id?: string;
}
export interface IslandBuilding {
  lessonId: string;
  slot: readonly [x: number, y: number];
  top: Vec3;
  itemIds: string[];
  floorIds: string[];
}
export interface IslandScene {
  unitId: string;
  scene: { items: IslandItem[]; u: number; pad: number; bounds: Vec3[] };
  buildings: IslandBuilding[];
  landmark: { courseId: string; state: LandmarkState; itemIds: string[] } | null;
  swekHome: Vec3 | null;
}

export const ISLAND_U = 30;
export const ISLAND_PAD = 0.35;

export function slotLayout(lessons: number, landmark: boolean): { width: number; lessonX: number[]; landmarkX: number | null } {
  const width = Math.max(3, lessons + (landmark ? 1 : 0));
  const start = lessons === 1 && !landmark ? 1 : 0;
  return {
    width,
    lessonX: Array.from({ length: lessons }, (_, i) => start + i),
    landmarkX: landmark ? lessons : null,
  };
}

export function islandScene(unit: PathUnit, theme: 'light' | 'dark', opts: { u?: number; pad?: number } = {}): IslandScene {
  const dark = theme === 'dark';
  const { width, lessonX, landmarkX } = slotLayout(unit.lessons.length, unit.landmark !== null);
  const items: IslandItem[] = [];
  const ground = new Map<string, IslandItem>();
  for (let x = 0; x < width; x++)
    for (let y = 0; y < 3; y++) {
      items.push({ x, y, z: -1, t: 'cliff' });
      const cell: IslandItem = { x, y, z: 0, t: (x === 0 && y === 2) || (x === width - 1 && y === 0) ? 'park' : 'base' };
      items.push(cell);
      ground.set(`${x},${y}`, cell);
    }

  const buildings: IslandBuilding[] = [];
  unit.lessons.forEach((lesson, i) => {
    const x = lessonX[i]!;
    const y = 1;
    const idOf = (z: number) => `b:${lesson.id}:${z}`;
    const itemIds: string[] = [];
    const floorIds: string[] = [];
    const add = (z: number, t: IslandBlock, floor: boolean) => {
      items.push({ x, y, z, t, id: idOf(z) });
      itemIds.push(idOf(z));
      if (floor) floorIds.push(idOf(z));
    };
    let topZ: number;
    const { state } = lesson;
    if (state.kind === 'not-started') {
      if (!dark) {
        const g = ground.get(`${x},${y}`)!;
        g.t = 'lot';
        g.id = idOf(0);
        itemIds.push(idOf(0));
        topZ = 1;
      } else {
        add(1, 'locked', false);
        // The rust block follows the lesson index, as in 07 (not the slot), so a layout change must not move it.
        if (i === 1) {
          add(2, 'rust', false);
          topZ = 3;
        } else topZ = 2;
      }
    } else if (state.kind === 'in-progress') {
      add(1, 'build', false);
      topZ = 2;
    } else {
      for (let z = 1; z <= state.level; z++)
        add(z, z < state.level ? 'floor' : state.due ? 'fading' : state.level === 3 ? 'roofM' : 'roof', true);
      topZ = state.level + 1;
    }
    buildings.push({ lessonId: lesson.id, slot: [x, y], top: [x, y, topZ], itemIds, floorIds });
  });

  let landmark: IslandScene['landmark'] = null;
  if (unit.landmark !== null && landmarkX !== null) {
    const p = `lm:${unit.courseId}`;
    const ids: string[] = [];
    const add = (x: number, y: number, z: number, t: IslandBlock, key: string | number) => {
      items.push({ x, y, z, t, id: `${p}:${key}` });
      ids.push(`${p}:${key}`);
    };
    if (unit.landmark === 'planned') {
      if (!dark) {
        const g = ground.get(`${landmarkX},1`)!;
        g.t = 'lot';
        g.id = `${p}:0`;
        ids.push(`${p}:0`);
      } else add(landmarkX, 1, 1, 'rust', 1);
      add(landmarkX + 0.15, 1.15, 1, 'flag', 'flag');
    } else {
      for (let z = 1; z <= 3; z++) add(landmarkX, 1, z, 'floor', z);
      add(landmarkX, 1, 4, 'roofM', 4);
      add(landmarkX + 0.15, 1.15, 5, 'flag', 'flag');
    }
    landmark = { courseId: unit.courseId, state: unit.landmark, itemIds: ids };
  }

  let swekHome: Vec3 | null = null;
  if (unit.here) {
    const inProgress = unit.lessons.findIndex((l) => l.state.kind === 'in-progress');
    const at = inProgress >= 0 ? inProgress : unit.lessons.findIndex((l) => l.state.kind === 'not-started');
    if (at >= 0) swekHome = buildings[at]!.top;
  }

  return {
    unitId: unit.id,
    scene: {
      items,
      u: opts.u ?? ISLAND_U,
      pad: opts.pad ?? ISLAND_PAD,
      bounds: buildings.map((b) => [b.top[0], b.top[1], b.top[2] + 1.4] as const),
    },
    buildings,
    landmark,
    swekHome,
  };
}
