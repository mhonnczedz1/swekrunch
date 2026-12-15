import type { Item, ItemType } from './types.ts';

const NOT_SOLID: ReadonlySet<ItemType> = new Set<ItemType>(['robot', 'flag', 'slamp', 'lamp']);

/** Drops each `cliff` whose +x, +y, and +z cells are all solid. Solid: an item at integer x and y that isn't a robot, flag, slamp, or lamp. */
export function cullHidden(items: readonly Item[]): Item[] {
  const solid = new Set<string>();
  for (const it of items) {
    if (Number.isInteger(it.x) && Number.isInteger(it.y) && !NOT_SOLID.has(it.t)) solid.add(`${it.x},${it.y},${it.z}`);
  }
  return items.filter(
    (it) =>
      !(
        it.t === 'cliff' &&
        solid.has(`${it.x + 1},${it.y},${it.z}`) &&
        solid.has(`${it.x},${it.y + 1},${it.z}`) &&
        solid.has(`${it.x},${it.y},${it.z + 1}`)
      ),
  );
}
