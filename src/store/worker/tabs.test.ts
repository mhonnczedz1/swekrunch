// @vitest-environment node
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { ImportError, StoreError } from '../errors';
import { newEventId } from '../events';
import type { StoredEvent } from '../events';
import { fromWireError, toWireError } from '../rpc';
import type { Args, Method, Result, StoreChange, StoreStatus } from '../rpc';
import { StoreCore } from './core';
import type { PendingEvent } from './core';
import type { Sqlite3Db } from './migrations';
import { startOwnership } from './tabs';
import type { BroadcastChannelLike, OwnerHandle, Tabs } from './tabs';

let sqlite3: Awaited<ReturnType<typeof sqlite3InitModule>>;
beforeAll(async () => {
  sqlite3 = await sqlite3InitModule();
}, 30_000);

const T = 1767268800000;
const LOCK = 'swk-store';

/** Lets every queued microtask (including chained ones) run. Deterministic: no timers. */
async function settle(): Promise<void> {
  for (let i = 0; i < 500; i++) await Promise.resolve();
}

interface LockReq {
  owner: string;
  cb: (lock: unknown) => unknown;
  resolve(v: unknown): void;
  reject(e: unknown): void;
}

/** A first-in-first-out stand-in for navigator.locks, with a way to drop a holder as if its worker died. */
class FakeLocks {
  private holder: LockReq | null = null;
  private queue: LockReq[] = [];

  for(owner: string): LockManager {
    const request = (name: string, a: unknown, b?: unknown) => {
      expect(name).toBe(LOCK);
      const opts = typeof a === 'function' ? {} : (a as { ifAvailable?: boolean; mode?: string });
      expect(opts.mode ?? 'exclusive').toBe('exclusive');
      const cb = (typeof a === 'function' ? a : b) as LockReq['cb'];
      return new Promise((resolve, reject) => {
        const req: LockReq = { owner, cb, resolve, reject };
        if (!this.holder) this.grant(req);
        else if (opts.ifAvailable) {
          Promise.resolve()
            .then(() => cb(null))
            .then(resolve, reject);
        } else this.queue.push(req);
      });
    };
    return { request } as unknown as LockManager;
  }

  drop(owner: string): void {
    this.queue = this.queue.filter((r) => r.owner !== owner);
    const held = this.holder;
    if (held && held.owner === owner) {
      this.holder = null;
      held.reject(new Error('lock lost'));
      this.next();
    }
  }

  private grant(req: LockReq): void {
    this.holder = req;
    Promise.resolve()
      .then(() => req.cb({ name: LOCK, mode: 'exclusive' }))
      .then(
        (v) => this.release(req, () => req.resolve(v)),
        (e) => this.release(req, () => req.reject(e)),
      );
  }

  private release(req: LockReq, settleReq: () => void): void {
    if (this.holder !== req) return;
    this.holder = null;
    settleReq();
    this.next();
  }

  private next(): void {
    const req = this.queue.shift();
    if (req) this.grant(req);
  }
}

/** An in-memory broadcast bus: no echo to the sender, delivery on a microtask, and a way to silence a dead worker. */
class Bus {
  private members = new Map<string, Array<(e: { data: unknown }) => void>>();
  private dead = new Set<string>();

  channel(id: string): BroadcastChannelLike {
    const listeners: Array<(e: { data: unknown }) => void> = [];
    this.members.set(id, listeners);
    return {
      postMessage: (msg) => {
        if (this.dead.has(id)) return;
        const data = structuredClone(msg);
        for (const [other, fns] of this.members) {
          if (other === id) continue;
          queueMicrotask(() => {
            if (this.dead.has(other)) return;
            for (const fn of fns) fn({ data });
          });
        }
      },
      addEventListener: (_type, fn) => {
        listeners.push(fn);
      },
      close: () => {
        this.members.delete(id);
      },
    };
  }

  kill(id: string): void {
    this.dead.add(id);
  }
}

interface World {
  locks: FakeLocks;
  bus: Bus;
  db: Sqlite3Db;
  log: string[];
  stall: Set<string>;
  gates: Map<string, Promise<void>>; // a call on this worker waits for the gate before it runs
  openGates: Map<string, Promise<void>>; // an open on this worker waits for the gate
  failNext: StoreError | null; // the next call fails with this
  appends: number; // StoreCore.append invocations
  failOpens: number;
  opens(): number;
  closes(): number;
  worker(name: string, opts?: { hidden?: boolean; noLocks?: boolean }): Worker;
}

interface Worker {
  tabs: Tabs;
  changes: StoreChange[];
  statuses: StoreStatus[];
}

function world(): World {
  const db = new sqlite3.oo1.DB(':memory:');
  const locks = new FakeLocks();
  const bus = new Bus();
  const log: string[] = [];
  const w: World = {
    locks,
    bus,
    db,
    log,
    stall: new Set(),
    gates: new Map(),
    openGates: new Map(),
    failNext: null,
    appends: 0,
    failOpens: 0,
    opens: () => log.filter((l) => l.startsWith('open:')).length,
    closes: () => log.filter((l) => l.startsWith('close:')).length,
    worker(name, opts = {}) {
      const changes: StoreChange[] = [];
      const statuses: StoreStatus[] = [];
      const tabs = startOwnership({
        id: name,
        locks: opts.noLocks ? undefined : locks.for(name),
        channel: bus.channel(name),
        hidden: opts.hidden ?? false,
        onChange: (c) => changes.push(c),
        onStatus: (s) => statuses.push(s),
        open: async (emit): Promise<OwnerHandle> => {
          log.push(`open:${name}`);
          if (w.failOpens > 0) {
            w.failOpens--;
            throw new StoreError('unavailable', 'open failed');
          }
          await w.openGates.get(name);
          const core = StoreCore.open(db);
          return {
            async call<M extends Method>(method: M, args: Args<M>): Promise<Result<M>> {
              if (w.stall.has(name)) await new Promise<never>(() => {});
              await w.gates.get(name);
              if (w.failNext) {
                const error = w.failNext;
                w.failNext = null;
                throw error;
              }
              if (method === 'append') {
                w.appends++;
                const event = (args as [PendingEvent])[0];
                const stored = await core.append(event);
                emit({ kind: 'append', types: [event.type] });
                return stored as Result<M>;
              }
              if (method === 'countUnsynced') return core.countUnsynced() as Result<M>;
              throw new Error(`unexpected method ${method}`);
            },
            status: () => ({ state: 'ready', backend: 'memory', usingFallback: true, persistent: false, error: null }),
            async close() {
              log.push(`close:${name}`);
            },
          };
        },
      });
      return { tabs, changes, statuses };
    },
  };
  return w;
}

function pending(n: number): PendingEvent {
  return { id: newEventId(T + n), type: 'lesson.done', payload: { lesson: `l${n}` }, at: T + n, day: '2026-01-01' };
}

function append(w: Worker, event: PendingEvent): Promise<StoredEvent> {
  return w.tabs.call('append', [event]);
}

function rowIds(db: Sqlite3Db): string[] {
  return db.selectValues('SELECT id FROM events ORDER BY seq') as string[];
}

describe('ownership', () => {
  test('without Web Locks the worker owns the store right away', async () => {
    const w = world();
    const a = w.worker('A', { noLocks: true });
    expect(a.tabs.role()).toBe('owner');
    await settle();
    expect((await append(a, pending(1))).seq).toBe(1);
    expect(a.statuses.at(-1)).toMatchObject({ state: 'ready', role: 'owner', backend: 'memory' });
  });

  test('a second worker is a forwarder, and both workers see the change', async () => {
    const w = world();
    const a = w.worker('A');
    await settle();
    const b = w.worker('B');
    await settle();
    expect(a.tabs.role()).toBe('owner');
    expect(b.tabs.role()).toBe('forwarder');
    expect(b.statuses.at(-1)).toMatchObject({ state: 'ready', role: 'forwarder' });

    expect((await append(a, pending(1))).seq).toBe(1);
    expect((await append(b, pending(2))).seq).toBe(2);
    await settle();
    expect(a.changes.some((c) => c.kind === 'append')).toBe(true);
    expect(b.changes.some((c) => c.kind === 'append')).toBe(true);
    expect(w.opens()).toBe(1);
  });

  test('owner dies mid-call: the forwarder becomes owner and replays the call once', async () => {
    const w = world();
    const a = w.worker('A');
    await settle();
    const b = w.worker('B');
    await settle();

    w.stall.add('A');
    const result = append(b, pending(1));
    await settle();
    w.bus.kill('A');
    w.locks.drop('A');
    await settle();

    expect(b.tabs.role()).toBe('owner');
    const stored = await result;
    expect(stored.seq).toBe(1);
    expect(await b.tabs.call('countUnsynced', [])).toBe(1);
    expect(w.log).toEqual(['open:A', 'open:B']);
    expect(a.tabs.role()).toBe('owner');
  });
});

describe('handover on hide', () => {
  test('a lone hidden owner keeps the database open', async () => {
    const w = world();
    const a = w.worker('A');
    await settle();
    await a.tabs.setHidden(true);
    await settle();
    expect(a.tabs.role()).toBe('owner');
    expect(w.opens()).toBe(1);
    expect(w.closes()).toBe(0);
  });

  test('a visible tab claims the store when the owner hides', async () => {
    const w = world();
    const a = w.worker('A');
    await settle();
    const b = w.worker('B');
    await settle();
    await a.tabs.setHidden(true);
    await settle();

    expect(b.tabs.role()).toBe('owner');
    expect(a.tabs.role()).toBe('forwarder');
    expect(w.log).toEqual(['open:A', 'close:A', 'open:B']);
    expect(a.statuses.at(-1)).toMatchObject({ role: 'forwarder' });
    expect((await append(a, pending(1))).seq).toBe(1);
    expect(await b.tabs.call('countUnsynced', [])).toBe(1);
  });

  test('two hidden tabs do not bounce the store', async () => {
    const w = world();
    const a = w.worker('A');
    await settle();
    const b = w.worker('B');
    await settle();
    await b.tabs.setHidden(true);
    await settle();
    await a.tabs.setHidden(true);
    await settle();
    expect(a.tabs.role()).toBe('owner');
    expect(w.opens()).toBe(1);

    await b.tabs.setHidden(false);
    await settle();
    expect(b.tabs.role()).toBe('owner');
    expect(a.tabs.role()).toBe('forwarder');
    expect(w.opens()).toBe(2);
  });

  test('when the lock lands on a hidden tab first, ownership ends with the visible tab', async () => {
    const w = world();
    const a = w.worker('A');
    await settle();
    const b = w.worker('B', { hidden: true });
    await settle();
    const c = w.worker('C');
    await settle();

    const done = [a.tabs.setHidden(true)];
    done.push(append(a, pending(1)).then(() => undefined));
    done.push(append(b, pending(2)).then(() => undefined));
    done.push(append(c, pending(3)).then(() => undefined));
    await Promise.all(done);
    await settle();

    expect(c.tabs.role()).toBe('owner');
    expect(a.tabs.role()).toBe('forwarder');
    expect(b.tabs.role()).toBe('forwarder');
    expect(w.opens()).toBeLessThanOrEqual(3);
    expect(rowIds(w.db)).toHaveLength(3);
    expect(await c.tabs.call('countUnsynced', [])).toBe(3);
  });
});

describe('forwarded calls', () => {
  test('a forwarded failure keeps its code', async () => {
    const w = world();
    w.worker('A');
    await settle();
    const b = w.worker('B');
    await settle();
    w.failNext = new StoreError('quota', 'full');
    await expect(append(b, pending(1))).rejects.toMatchObject({ code: 'quota' });
    expect((await append(b, pending(1))).seq).toBe(1);
  });

  test('a forwarded append reaches the store once', async () => {
    const w = world();
    w.worker('A');
    await settle();
    const b = w.worker('B');
    await settle();
    await append(b, pending(1));
    expect(w.appends).toBe(1);
  });

  test('a call received during open is not run again when the owner announces', async () => {
    const w = world();
    const a = w.worker('A');
    await settle();
    w.worker('B');
    await settle();
    const c = w.worker('C');
    await settle();

    let openB!: () => void;
    w.openGates.set('B', new Promise<void>((resolve) => (openB = resolve)));
    w.bus.kill('A');
    w.locks.drop('A');
    await settle();
    expect(a.tabs.role()).toBe('owner');

    const result = append(c, pending(1));
    await settle();
    openB();
    expect((await result).seq).toBe(1);
    await settle();
    expect(w.appends).toBe(1);
    expect(c.changes.filter((x) => x.kind === 'append')).toHaveLength(1);
  });
});

describe('handover with calls in flight', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  test('the owner finishes an in-flight call before it closes', async () => {
    const w = world();
    const a = w.worker('A');
    await settle();
    const b = w.worker('B');
    await settle();

    let release!: () => void;
    w.gates.set('A', new Promise<void>((resolve) => (release = resolve)));
    const result = append(a, pending(1));
    await settle();
    const handover = a.tabs.setHidden(true);
    await settle();
    expect(w.closes()).toBe(0);
    expect(b.tabs.role()).toBe('forwarder');

    w.gates.delete('A');
    release();
    await handover;
    await settle();
    expect((await result).seq).toBe(1);
    expect(w.log).toEqual(['open:A', 'close:A', 'open:B']);
    expect(b.tabs.role()).toBe('owner');
  });

  test('a stuck call is given up on after 10 seconds', async () => {
    vi.useFakeTimers();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const w = world();
    const a = w.worker('A');
    await settle();
    const b = w.worker('B');
    await settle();

    w.stall.add('A');
    void append(a, pending(1));
    await settle();
    const handover = a.tabs.setHidden(true);
    await settle();
    expect(w.closes()).toBe(0);

    await vi.advanceTimersByTimeAsync(9_999);
    await settle();
    expect(w.closes()).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    await handover;
    await settle();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('[store]');
    expect(w.log.slice(0, 3)).toEqual(['open:A', 'close:A', 'open:B']);
    expect(b.tabs.role()).toBe('owner');
  });
});

describe('open failure', () => {
  test('the worker stays owner, reports the error, and opens again on the next call', async () => {
    const w = world();
    w.failOpens = 1;
    const a = w.worker('A');
    await settle();
    expect(a.tabs.role()).toBe('owner');
    expect(a.statuses.some((s) => s.state === 'error' && s.error === 'unavailable')).toBe(true);
    expect(w.opens()).toBe(1);

    expect(await a.tabs.call('countUnsynced', [])).toBe(0);
    expect(w.opens()).toBe(2);
    expect(a.statuses.at(-1)).toMatchObject({ state: 'ready', error: null, role: 'owner' });
  });

  test('a failed open rejects the call with its code', async () => {
    const w = world();
    w.failOpens = 2;
    const a = w.worker('A');
    await settle();
    await expect(a.tabs.call('countUnsynced', [])).rejects.toMatchObject({ code: 'unavailable' });
    expect(await a.tabs.call('countUnsynced', [])).toBe(0);
  });
});

describe('stop', () => {
  test('closes the handle and hands the lock to the next worker', async () => {
    const w = world();
    const a = w.worker('A');
    await settle();
    const b = w.worker('B');
    await settle();
    await a.tabs.stop();
    await settle();
    expect(w.log).toEqual(['open:A', 'close:A', 'open:B']);
    expect(b.tabs.role()).toBe('owner');
  });
});

describe('wire errors', () => {
  test('a quota StoreError round-trips', () => {
    const back = fromWireError(toWireError(new StoreError('quota', 'full')));
    expect(back).toBeInstanceOf(StoreError);
    expect(back.code).toBe('quota');
    expect(back.message).toBe('full');
  });

  test('an ImportError keeps its reason and count', () => {
    const wire = toWireError(new ImportError('invalid-events', 2));
    expect(wire).toMatchObject({ code: 'import-invalid', reason: 'invalid-events', invalidCount: 2 });
    const back = fromWireError(wire);
    expect(back).toBeInstanceOf(ImportError);
    expect((back as ImportError).reason).toBe('invalid-events');
    expect((back as ImportError).invalidCount).toBe(2);
  });

  test('a plain Error becomes unavailable', () => {
    expect(toWireError(new Error('boom'))).toMatchObject({ code: 'unavailable', message: 'boom' });
    expect(toWireError('weird')).toMatchObject({ code: 'unavailable' });
  });
});
