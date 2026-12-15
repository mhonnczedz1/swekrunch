// Where Swek stands on the path, and arcs that clear taller buildings. Pure: no DOM, no engine.
import type { IslandScene, PathModel, Vec3 } from '@/features/path';

export interface SwekSpot {
  unitId: string;
  homeLessonId: string;
  home: Vec3;
  targets: Vec3[];
  tops: Vec3[];
}

/** How far above a building's top Swek's cell origin stays while he passes over it. */
export const HOP_CLEARANCE = 0.1;

const sameSpot = (a: Vec3, b: Vec3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

export function swekSpot(model: PathModel, scenes: readonly IslandScene[]): SwekSpot | null {
  const unit = model.here ? model.units.find((u) => u.id === model.here!.unitId) : model.units[model.units.length - 1];
  if (!unit) return null;
  const scene = scenes.find((s) => s.unitId === unit.id);
  if (!scene || scene.buildings.length === 0) return null;

  let homeLessonId: string;
  let home: Vec3;
  if (model.here) {
    const building = scene.buildings.find((b) => b.lessonId === model.here!.lessonId);
    const at = scene.swekHome ?? building?.top;
    if (!building || !at) return null;
    homeLessonId = building.lessonId;
    home = at;
  } else {
    const last = scene.buildings[scene.buildings.length - 1]!;
    homeLessonId = last.lessonId;
    home = last.top;
  }

  const builtIds = new Set(unit.lessons.filter((l) => l.state.kind === 'built').map((l) => l.id));
  const targets = scene.buildings
    .filter((b) => builtIds.has(b.lessonId) && b.lessonId !== homeLessonId && !sameSpot(b.top, home))
    .map((b) => b.top);
  return { unitId: unit.id, homeLessonId, home, targets, tops: scene.buildings.map((b) => b.top) };
}

/**
 * The engine's hop height (`0.9 + max(0, to.z - from.z) * 0.5`), raised when a taller building sits
 * between the two spots on the same row, so Swek's cell origin stays HOP_CLEARANCE above its roof
 * wherever it is within 0.5 of that building's x. The arc is concave, so its two ends are enough.
 */
export function hopHeightOver(from: Vec3, to: Vec3, tops: readonly Vec3[]): number {
  let height = 0.9 + Math.max(0, to[2] - from[2]) * 0.5;
  const dx = to[0] - from[0];
  if (dx === 0) return height;
  const lo = Math.min(from[0], to[0]);
  const hi = Math.max(from[0], to[0]);
  for (const top of tops) {
    if (top[1] !== from[1] || top[0] <= lo || top[0] >= hi) continue;
    for (const x of [top[0] - 0.5, top[0] + 0.5]) {
      const t = (x - from[0]) / dx;
      if (t <= 0 || t >= 1) continue;
      const needed = (top[2] + HOP_CLEARANCE - (from[2] + (to[2] - from[2]) * t)) / (4 * t * (1 - t));
      if (needed > height) height = needed;
    }
  }
  return height;
}
