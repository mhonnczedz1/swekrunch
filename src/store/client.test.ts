// @vitest-environment node
import { describe, expect, test, vi } from 'vitest';
import { localDay } from './day';
import { ImportError, StoreError } from './errors';
import type { PageToWorker, WorkerToPage } from './rpc';
import { createClient } from './client';
import type { WorkerLike } from './client';
import { append } from './index';

class FakeWorker implements WorkerLike {
  sent: PageToWorker[] = [];
  onmessage: ((e: { data: WorkerToPage }) => void) | null = null;
  onerror: ((e: unknown) => void) | null = null;
  postMessage(msg: PageToWorker): void {
    this.sent.push(msg);
  }
  say(data: WorkerToPage): void {
    this.onmessage?.({ data });
  }
  calls() {
    return this.sent.filter((m): m is Extract<PageToWorker, { type: 'call' }> => m.type === 'call');
  }
}

const READY = {
  state: 'ready',
  backend: 'memory',
  usingFallback: true,
  persistent: false,
  role: 'owner',
  error: null,
} as const;

function make(opts: { force?: () => string | null; hidden?: boolean } = {}) {
  const worker = new FakeWorker();
  let hiddenListener: ((h: boolean) => void) | null = null;
  const client = createClient({
    spawn: () => worker,
    readForce: opts.force ?? (() => null),
    isHidden: () => opts.hidden ?? false,
    onHiddenChange: (l) => {
      hiddenListener = l;
    },
  });
  return { worker, client, setHidden: (h: boolean) => hiddenListener?.(h) };
}

const tick = () => new Promise((r) => setTimeout(r, 0));

async function rejection(p: Promise<unknown>): Promise<StoreError> {
  try {
    await p;
  } catch (e) {
    return e as StoreError;
  }
  throw new Error('expected a rejection');
}

describe('client', () => {
  test('init message carries force and visibility', () => {
    const a = make({ force: () => 'indexeddb' });
    a.client.start();
    expect(a.worker.sent[0]).toEqual({ type: 'init', force: 'indexeddb', hidden: false });
    const b = make({ force: () => 'nonsense' });
    b.client.start();
    expect(b.worker.sent[0]).toEqual({ type: 'init', force: null, hidden: false });
    const c = make({
      force: () => {
        throw new Error('denied');
      },
      hidden: true,
    });
    c.client.start();
    expect(c.worker.sent[0]).toEqual({ type: 'init', force: null, hidden: true });
  });

  test('visibility changes post hidden', () => {
    const t = make();
    t.client.start();
    t.setHidden(true);
    expect(t.worker.sent.at(-1)).toEqual({ type: 'hidden', hidden: true });
  });

  test('calls wait for ready, then resolve from answers', async () => {
    const t = make();
    t.client.start();
    const p = t.client.countUnsynced();
    await tick();
    expect(t.worker.calls()).toHaveLength(0);
    t.worker.say({ type: 'status', status: READY });
    await tick();
    const [call] = t.worker.calls();
    expect(call).toMatchObject({ method: 'countUnsynced', args: [] });
    t.worker.say({ type: 'answer', reqId: call!.reqId, ok: true, value: 4 });
    expect(await p).toBe(4);
  });

  test('calls reject with unavailable when the worker reports an error state', async () => {
    const t = make();
    t.client.start();
    const p = t.client.countUnsynced();
    t.worker.say({ type: 'status', status: { ...READY, state: 'error', error: 'unavailable' } });
    expect((await rejection(p)).code).toBe('unavailable');
  });

  test('calls reject with unavailable when the worker fires onerror first', async () => {
    const t = make();
    t.client.start();
    const p = t.client.countUnsynced();
    t.worker.onerror?.(new Error('boom'));
    expect((await rejection(p)).code).toBe('unavailable');
    expect((await rejection(t.client.countUnsynced())).code).toBe('unavailable');
  });

  test('a worker load failure is handled, not left as an uncaught error', () => {
    const t = make();
    t.client.start();
    const preventDefault = vi.fn();
    t.worker.onerror?.({ preventDefault });
    expect(preventDefault).toHaveBeenCalledTimes(1);
  });

  test('error answers rethrow as StoreError and ImportError', async () => {
    const t = make();
    t.client.start();
    t.worker.say({ type: 'status', status: READY });
    const p = t.client.countUnsynced();
    await tick();
    t.worker.say({ type: 'answer', reqId: t.worker.calls()[0]!.reqId, ok: false, error: { code: 'quota', message: 'full' } });
    const e = await rejection(p);
    expect(e).toBeInstanceOf(StoreError);
    expect(e.code).toBe('quota');

    const q = t.client.countUnsynced();
    await tick();
    t.worker.say({
      type: 'answer',
      reqId: t.worker.calls()[1]!.reqId,
      ok: false,
      error: { code: 'import-invalid', message: 'bad', reason: 'invalid-events', invalidCount: 3 },
    });
    const ie = (await rejection(q)) as ImportError;
    expect(ie).toBeInstanceOf(ImportError);
    expect(ie.reason).toBe('invalid-events');
    expect(ie.invalidCount).toBe(3);
  });

  test('append fills id, at and day on the calling thread', async () => {
    const t = make();
    t.client.start();
    t.worker.say({ type: 'status', status: READY });
    const p = t.client.append({ type: 'lesson.step', payload: { lesson: 'l1', stepId: 's1', stepKind: 'read' } });
    await tick();
    const [call] = t.worker.calls();
    const sent = call!.args[0] as { id: string; at: number; day: string; type: string };
    expect(sent.day).toBe(localDay(sent.at));
    expect(parseInt(sent.id.replaceAll('-', '').slice(0, 12), 16)).toBe(sent.at);
    t.worker.say({ type: 'answer', reqId: call!.reqId, ok: true, value: { ...sent, seq: 1 } });
    expect((await p).id).toBe(sent.id);
  });

  test('listUnsynced posts the default limit', async () => {
    const t = make();
    t.client.start();
    t.worker.say({ type: 'status', status: READY });
    void t.client.listUnsynced();
    await tick();
    expect(t.worker.calls()[0]).toMatchObject({ method: 'listUnsynced', args: [500] });
  });

  test('subscribe gets changes and status listeners get updates', () => {
    const t = make();
    t.client.start();
    const changes: unknown[] = [];
    const statuses: unknown[] = [];
    const off = t.client.subscribe((c) => changes.push(c));
    t.client.onStatus((s) => statuses.push(s));
    t.worker.say({ type: 'change', change: { kind: 'append', types: ['lesson.step'] } });
    t.worker.say({ type: 'status', status: READY });
    off();
    t.worker.say({ type: 'change', change: { kind: 'merge', types: [] } });
    expect(changes).toHaveLength(1);
    expect(statuses).toEqual([READY]);
    expect(t.client.getStatus()).toEqual(READY);
  });

  test('the default client rejects with unavailable without a window', async () => {
    const e = await rejection(append({ type: 'lesson.step', payload: { lesson: 'l1', stepId: 's1', stepKind: 'read' } }));
    expect(e.code).toBe('unavailable');
  });
});
