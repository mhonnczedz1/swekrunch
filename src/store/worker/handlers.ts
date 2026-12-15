import { StoreError } from '../errors';
import { IMPORT_MAX_BYTES } from '../events';
import { ImportError } from '../errors';
import { buildExport, parseExport } from '../transfer';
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

/** One function per call-map method.  */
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
    async exportAll() {
      return JSON.stringify(buildExport(core.allRows(), core.deviceId, deps.now()));
    },
    async importMerge(file) {
      if (file.size > IMPORT_MAX_BYTES) throw new ImportError('too-large', 0, 'the file is too large');
      const events = parseExport(await file.text());
      const { added } = await core.merge(events, 'import');
      if (added > 0) emit({ kind: 'merge', types: [...new Set(events.map((e) => e.type))] });
      return { added };
    },
    async reset(ids) {
      if (core.getMeta('signed_in') === '1') {
        await core.reset(ids.resetId, ids.at, ids.day);
        emit({ kind: 'reset', types: ['reset'] });
      } else {
        await core.clear(ids.clearToken);
        emit({ kind: 'clear', types: [] });
      }
    },
    async clearDevice(token) {
      await core.clear(token);
      emit({ kind: 'clear', types: [] });
    },
    async query(name) {
      return cache.query(name);
    },
    async viewTimings() {
      return cache.timings();
    },
  };
}
