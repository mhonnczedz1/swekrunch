// Which floors and landmarks were earned since the path was last seen. Pure.
import type { IslandScene } from './island-scene';
import type { PathModel } from './model';

export const SEEN_KEY = 'ext.path-home.seen';

export interface SeenSnapshot {
  v: 1;
  floors: Record<string, number>;
  raised: string[];
}

export function parseSeen(raw: string | null): SeenSnapshot | null {
  if (raw === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const { v, floors, raised } = data as Record<string, unknown>;
  if (v !== 1) return null;
  if (typeof floors !== 'object' || floors === null || Array.isArray(floors)) return null;
  if (!Object.values(floors).every((n) => Number.isInteger(n) && (n as number) >= 0)) return null;
  if (!Array.isArray(raised) || !raised.every((r) => typeof r === 'string')) return null;
  return { v: 1, floors: { ...(floors as Record<string, number>) }, raised: [...(raised as string[])] };
}

export function snapshotOf(model: PathModel): SeenSnapshot {
  const floors: Record<string, number> = {};
  const raised: string[] = [];
  for (const unit of model.units) {
    for (const l of unit.lessons) floors[l.id] = l.state.kind === 'built' ? l.state.level : 0;
    if (unit.landmark === 'raised') raised.push(unit.courseId);
  }
  return { v: 1, floors, raised };
}

/** unitId -> item IDs to rise, in lesson order with each building's bottom floor first. Empty on the first visit. */
export function earnedIds(seen: SeenSnapshot | null, model: PathModel, scenes: readonly IslandScene[]): Map<string, string[]> {
  const result = new Map<string, string[]>();
  if (!seen) return result;
  const unitById = new Map(model.units.map((u) => [u.id, u]));
  for (const scene of scenes) {
    if (!unitById.has(scene.unitId)) continue;
    const ids: string[] = [];
    for (const b of scene.buildings) {
      const before = Object.hasOwn(seen.floors, b.lessonId) ? seen.floors[b.lessonId]! : 0;
      ids.push(...b.floorIds.slice(Math.max(0, before)));
    }
    if (scene.landmark?.state === 'raised' && !seen.raised.includes(scene.landmark.courseId)) ids.push(...scene.landmark.itemIds);
    if (ids.length > 0) result.set(scene.unitId, ids);
  }
  return result;
}
