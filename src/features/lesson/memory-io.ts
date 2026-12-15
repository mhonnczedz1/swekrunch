'use client';
import { useSyncExternalStore } from 'react';
import { StoreError, checkPayload, newEventId } from '@/store';
import type { AppendableType, NewEvent, StoreErrorCode, ViewEvent, ViewName, ViewResult } from '@/store';
import { localDay } from '@/store/day';
import { VIEWS } from '@/store/views';
import type { CatalogIndex, ViewContext, ViewDef } from '@/store/views/define';
import type { LessonIO } from './io';

interface Saved {
  events: ViewEvent[];
  meta: Record<string, string>;
}

function load(key: string | undefined): Saved {
  if (!key) return { events: [], meta: {} };
  try {
    const parsed = JSON.parse(sessionStorage.getItem(key) ?? 'null') as Partial<Saved> | null;
    if (parsed && Array.isArray(parsed.events) && parsed.meta && typeof parsed.meta === 'object') {
      return { events: parsed.events, meta: parsed.meta };
    }
  } catch {
    // unreadable or unavailable storage: start empty
  }
  return { events: [], meta: {} };
}

/** An in-memory store for tests and the lab: same views, no worker. */
export function createMemoryIO(opts: {
  catalog: CatalogIndex;
  now?: () => number;
  fail?: StoreErrorCode;
  persistKey?: string;
}): LessonIO & { events(): ViewEvent[]; meta(): Record<string, string> } {
  const now = opts.now ?? Date.now;
  const saved = load(opts.persistKey);
  let events: ViewEvent[] = saved.events;
  let meta: Record<string, string> = saved.meta;
  const listeners = new Set<() => void>();
  let version = 0;

  const persist = () => {
    if (!opts.persistKey) return;
    try {
      sessionStorage.setItem(opts.persistKey, JSON.stringify({ events, meta }));
    } catch {
      // storage full or unavailable: keep going in memory
    }
  };
  const changed = () => {
    version += 1;
    persist();
    for (const l of [...listeners]) l();
  };

  const cache = new Map<string, { version: number; value: unknown }>();
  function compute(name: ViewName): unknown {
    const hit = cache.get(name);
    if (hit && hit.version === version) return hit.value;
    const at = now();
    const ctx: ViewContext = {
      now: at,
      today: localDay(at),
      catalog: opts.catalog,
      view: <R>(def: ViewDef<string, R>) => def.compute(events, ctx),
    };
    const def = (VIEWS as readonly ViewDef[]).find((v) => v.name === name);
    if (!def) throw new StoreError('view-failed', `unknown view ${name}`);
    const value = def.compute(events, ctx);
    cache.set(name, { version, value });
    return value;
  }

  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => void listeners.delete(l);
  };

  return {
    async append<T extends AppendableType>(event: NewEvent<T>) {
      if (opts.fail) throw new StoreError(opts.fail);
      const payload = checkPayload(event.type, event.payload);
      const at = now();
      const seq = (events[events.length - 1]?.seq ?? 0) + 1;
      events = [
        ...events,
        { id: newEventId(at), device: 'memory', seq, type: event.type, payload, at, day: localDay(at) } as ViewEvent,
      ];
      changed();
    },
    async getMeta(key) {
      return meta[key] ?? null;
    },
    async setMeta(key, value) {
      meta = { ...meta, [key]: value };
      persist();
    },
    useView<K extends ViewName>(name: K): ViewResult<K> | undefined {
       
      return useSyncExternalStore(
        subscribe,
        () => compute(name) as ViewResult<K>,
        () => compute(name) as ViewResult<K>,
      );
    },
    events: () => events,
    meta: () => meta,
  };
}
