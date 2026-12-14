import { localDay } from '../day';
import { StoreError } from '../errors';
import type { CatalogIndex, ViewContext, ViewDef } from '../views/define';
import type { StoreCore } from './core';

export interface ViewCache {
  /** Throws StoreError('view-failed') naming the view. */
  query(name: string): unknown;
  /** Every view in `views`: ms of its last compute, null before the first. */
  timings(): Record<string, number | null>;
}

interface Entry {
  version: number;
  today: string;
  result: unknown;
}

export function createViewCache(deps: {
  core: Pick<StoreCore, 'visible' | 'version'>;
  views: readonly ViewDef[];
  catalog: CatalogIndex;
  now(): number;
  timeZone?: string;
}): ViewCache {
  const { core, catalog } = deps;
  const byName = new Map<string, ViewDef>(deps.views.map((v) => [v.name, v]));
  const entries = new Map<string, Entry>();
  const times = new Map<string, number>();

  function resolve(name: string, now: number, today: string, stack: readonly string[]): unknown {
    const def = byName.get(name);
    if (!def) throw new StoreError('view-failed', `unknown view "${name}"`);
    if (stack.includes(name)) {
      throw new StoreError('view-failed', `view cycle: ${[...stack, name].join(' -> ')}`);
    }
    const version = core.version();
    const hit = entries.get(name);
    if (hit && hit.version === version && hit.today === today) return hit.result;

    const path = [...stack, name];
    const ctx: ViewContext = {
      now,
      today,
      catalog,
      view<R>(other: ViewDef<string, R>): R {
        return resolve(other.name, now, today, path) as R;
      },
    };
    const started = performance.now();
    let result: unknown;
    try {
      result = def.compute(core.visible(), ctx);
    } catch (error) {
      if (error instanceof StoreError && error.code === 'view-failed') throw error;
      const reason = error instanceof Error ? error.message : String(error);
      throw new StoreError('view-failed', `view "${name}" failed: ${reason}`, { cause: error });
    }
    times.set(name, performance.now() - started);
    entries.set(name, { version, today, result });
    return result;
  }

  return {
    query(name) {
      const now = deps.now();
      return resolve(name, now, localDay(now, deps.timeZone), []);
    },
    timings() {
      const out: Record<string, number | null> = {};
      for (const name of byName.keys()) out[name] = times.get(name) ?? null;
      return out;
    },
  };
}
