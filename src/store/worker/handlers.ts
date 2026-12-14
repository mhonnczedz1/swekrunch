import { StoreError } from '../errors';
import type { Args, Method, Result, StoreChange } from '../rpc';
import type { StoreCore } from './core';
import type { ViewCache } from './view-cache';

export type Handlers = { [M in Method]: (...args: Args<M>) => Promise<Result<M>> };

/** The type says `ext.` only, but forwarded calls are untyped, so the worker checks too. */
function requireExtKey(key: unknown): void {
  if (typeof key !== 'string' || !key.startsWith('ext.')) {
    throw new StoreError('invalid-event', 'meta keys from callers must start with "ext."');
  }
}

/** One function per call-map method. Task 9 adds export, import, reset and clear. */
export function createHandlers(deps: {
  core: StoreCore;
  cache: ViewCache;
  emit(change: StoreChange): void; // tabs passes it to every page
  now(): number;
}): Handlers {
  const { core, cache, emit } = deps;
  return {
    async append(event) {
      const stored = await core.append(event);
      emit({ kind: 'append', types: [stored.type] });
      return stored;
    },
    async setSignedIn(signedIn, accountId) {
      // A different account gets every event again, so the next account receives the whole log.
      if (signedIn && accountId !== undefined && core.getMeta('account') !== accountId) {
        await core.markAllUnsynced();
        await core.setMeta('account', accountId);
      }
      await core.setMeta('signed_in', signedIn ? '1' : '0');
    },
    async deviceId() {
      return core.deviceId;
    },
    async listUnsynced(limit) {
      return core.listUnsynced(limit);
    },
    async countUnsynced() {
      return core.countUnsynced();
    },
    async markSynced(ids) {
      await core.markSynced(ids);
    },
    async mergeEvents(events) {
      const result = await core.merge(events, 'sync');
      if (result.added > 0) {
        const types = new Set<string>();
        for (const item of events) {
          const type = (item as { type?: unknown } | null)?.type;
          if (typeof type === 'string') types.add(type);
        }
        emit({ kind: 'merge', types: [...types] });
      }
      return result;
    },
    async getMeta(key) {
      requireExtKey(key);
      return core.getMeta(key);
    },
    async setMeta(key, value) {
      requireExtKey(key);
      await core.setMeta(key, value);
    },
    async query(name) {
      return cache.query(name);
    },
    async viewTimings() {
      return cache.timings();
    },
  };
}
