import { StoreError } from '../errors';
import type { StoreErrorCode } from '../errors';
import { fromWireError, toWireError } from '../rpc';
import type { Args, Method, Result, StoreChange, StoreStatus, WireError } from '../rpc';

export interface BroadcastChannelLike {
  postMessage(msg: unknown): void; // like BroadcastChannel, never delivered to the sender
  addEventListener(type: 'message', fn: (e: { data: unknown }) => void): void;
  close(): void;
}

export interface OwnerHandle {
  call<M extends Method>(method: M, args: Args<M>): Promise<Result<M>>;
  status(): Omit<StoreStatus, 'role'>;
  close(): Promise<void>; // Backend.close: closes the database and releases OPFS files
}

export interface Tabs {
  role(): 'owner' | 'forwarder' | null; // null while starting
  call<M extends Method>(method: M, args: Args<M>): Promise<Result<M>>;
  setHidden(hidden: boolean): Promise<void>;
  stop(): Promise<void>; // closes the handle if owner and releases the lock
}

const LOCK_NAME = 'swk-store';
const HANDOVER_WAIT_MS = 10_000;
const ANSWER_CACHE_MAX = 200;

type BaseStatus = Omit<StoreStatus, 'role'>;
type Role = 'owner' | 'forwarder' | null;

const STARTING: BaseStatus = { state: 'starting', backend: null, usingFallback: false, persistent: false, error: null };

/** Messages on the channel between workers. */
type Msg =
  | { t: 'call'; from: string; callId: number; method: Method; args: unknown[] }
  | { t: 'answer'; to: string; callId: number; ok: true; value: unknown }
  | { t: 'answer'; to: string; callId: number; ok: false; error: WireError }
  | { t: 'change'; change: StoreChange }
  | { t: 'status'; status: BaseStatus }
  | { t: 'owner'; from: string; status: BaseStatus } // a new owner announces itself
  | { t: 'who' } // a new forwarder asks the owner for its status
  | { t: 'claim'; from: string }
  | { t: 'unclaim'; from: string };

interface PendingCall {
  method: Method;
  args: unknown[];
  resolve(value: unknown): void;
  reject(error: unknown): void;
}

/**
 * Decides which worker owns the database. One worker holds the `swk-store` Web Lock and opens the store;
 * every other worker forwards its calls over the channel and keeps one lock request queued, so a closed or
 * crashed owner hands over by itself. A hidden owner also hands over while a visible tab is waiting.
 */
export function startOwnership(deps: {
  id: string;
  locks: LockManager | undefined;
  channel: BroadcastChannelLike;
  open(emit: (change: StoreChange) => void): Promise<OwnerHandle>;
  hidden: boolean;
  onChange(change: StoreChange): void;
  onStatus(status: StoreStatus): void;
}): Tabs {
  const { id, locks, channel } = deps;

  let role: Role = null;
  let hidden = deps.hidden;
  let stopped = false;
  let handle: OwnerHandle | null = null;
  let opening: Promise<OwnerHandle> | null = null;
  let failure: StoreErrorCode | null = null;
  let knownStatus: BaseStatus = STARTING;
  let lastKey = '';
  let releaseLock: (() => void) | null = null;
  let handingOver = false;
  let handoverPromise: Promise<void> | null = null;
  let inflight = 0;
  let epoch = 0; // bumped when a handover gives up on stuck calls, so their late settling is not counted
  const answered = new Map<string, Promise<Msg>>(); // forwarded calls by `from:callId`, so a resend is answered once
  let idleWaiters: Array<() => void> = [];
  let nextCallId = 1;
  const pending = new Map<number, PendingCall>();
  const claims = new Set<string>();

  const post = (msg: Msg): void => channel.postMessage(msg);

  function emit(change: StoreChange): void {
    deps.onChange(change);
    post({ t: 'change', change });
  }

  function ownerStatus(): BaseStatus {
    if (handle) return handle.status();
    if (failure) return { state: 'error', backend: null, usingFallback: false, persistent: false, error: failure };
    return STARTING;
  }

  /** Tells this worker's page, and the other workers, the owner's status if it changed. */
  function publish(): void {
    if (role !== 'owner') return;
    const base = ownerStatus();
    const key = JSON.stringify(base);
    if (key === lastKey) return;
    lastKey = key;
    knownStatus = base;
    deps.onStatus({ ...base, role: 'owner' });
    post({ t: 'status', status: base });
  }

  function announce(): void {
    const base = ownerStatus();
    lastKey = JSON.stringify(base);
    knownStatus = base;
    deps.onStatus({ ...base, role: 'owner' });
    post({ t: 'owner', from: id, status: base });
  }

  function ensureHandle(): Promise<OwnerHandle> {
    if (handle) return Promise.resolve(handle);
    if (!opening) {
      const attempt: Promise<OwnerHandle> = deps.open(emit).then(
        (h) => {
          handle = h;
          if (opening === attempt) opening = null;
          failure = null;
          publish();
          return h;
        },
        (error: unknown) => {
          if (opening === attempt) opening = null;
          failure = toWireError(error).code;
          publish();
          throw error;
        },
      );
      opening = attempt;
    }
    return opening;
  }

  function wakeIdle(): void {
    if (inflight > 0) return;
    const waiters = idleWaiters;
    idleWaiters = [];
    for (const wake of waiters) wake();
  }

  function waitIdle(): Promise<void> {
    if (inflight === 0) return Promise.resolve();
    return new Promise((resolve) => idleWaiters.push(resolve));
  }

  /** Waits for in-flight calls, but gives up after HANDOVER_WAIT_MS so a stuck call cannot pin the lock. */
  async function waitIdleBounded(): Promise<void> {
    if (inflight === 0) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timedOut = await Promise.race([
      waitIdle().then(() => false),
      new Promise<boolean>((resolve) => {
        timer = setTimeout(() => resolve(true), HANDOVER_WAIT_MS);
      }),
    ]);
    clearTimeout(timer);
    if (timedOut) {
      console.warn('[store] handover: in-flight calls did not settle in time; closing anyway');
      epoch++;
      inflight = 0;
      const waiters = idleWaiters;
      idleWaiters = [];
      for (const wake of waiters) wake();
    }
  }

  async function execute(method: Method, args: unknown[]): Promise<unknown> {
    inflight++;
    const started = epoch;
    try {
      const h = await ensureHandle();
      return await (h.call as (m: Method, a: unknown[]) => Promise<unknown>)(method, args);
    } finally {
      if (started === epoch) inflight--;
      publish();
      wakeIdle();
    }
  }

  function runLocal(callId: number): void {
    const entry = pending.get(callId);
    if (!entry) return;
    execute(entry.method, entry.args).then(
      (value) => {
        if (pending.delete(callId)) entry.resolve(value);
      },
      (error: unknown) => {
        if (pending.delete(callId)) entry.reject(fromWireError(toWireError(error)));
      },
    );
  }

  function dispatch(callId: number): void {
    const entry = pending.get(callId);
    if (!entry) return;
    if (role === 'owner') {
      if (!handingOver) runLocal(callId);
      return; // while handing over, the call waits for the next owner's announcement
    }
    post({ t: 'call', from: id, callId, method: entry.method, args: entry.args });
  }

  function call<M extends Method>(method: M, args: Args<M>): Promise<Result<M>> {
    if (stopped) return Promise.reject(new StoreError('unavailable', 'the store has stopped'));
    return new Promise((resolve, reject) => {
      const callId = nextCallId++;
      pending.set(callId, { method, args: args as unknown[], resolve: resolve as (v: unknown) => void, reject });
      dispatch(callId);
    });
  }

  function becomeOwner(): void {
    role = 'owner';
    handingOver = false;
    lastKey = '';
    claims.clear(); // anyone still waiting for a visible owner claims again when we announce
    post({ t: 'unclaim', from: id });
    publish();
    const attempt = ensureHandle();
    for (const callId of [...pending.keys()]) runLocal(callId);
    attempt.then(
      () => settled(),
      () => settled(),
    );
  }

  function settled(): void {
    if (stopped || role !== 'owner') return;
    announce();
    void maybeHandOver();
  }

  function becomeForwarder(): void {
    role = 'forwarder';
    deps.onStatus({ ...knownStatus, role: 'forwarder' });
    post({ t: 'who' });
  }

  function maybeHandOver(): Promise<void> {
    if (handoverPromise) return handoverPromise;
    if (stopped || !locks || role !== 'owner' || !hidden || claims.size === 0 || opening) return Promise.resolve();
    handoverPromise = handOver().finally(() => {
      handoverPromise = null;
    });
    return handoverPromise;
  }

  async function handOver(): Promise<void> {
    handingOver = true;
    await waitIdleBounded();
    const h = handle;
    handle = null;
    if (h) {
      try {
        await h.close();
      } catch {
        // The files are released on the next open's retry; the lock still has to move on.
      }
    }
    const release = releaseLock;
    releaseLock = null;
    role = 'forwarder';
    handingOver = false;
    answered.clear();
    deps.onStatus({ ...knownStatus, role: 'forwarder' });
    release?.();
  }

  function requestLock(ifAvailable: boolean): void {
    if (!locks || stopped) return;
    let wasOwner = false;
    const granted = (lock: Lock | null): Promise<void> | undefined => {
      if (stopped) return undefined;
      if (lock === null) {
        becomeForwarder();
        requestLock(false);
        return undefined;
      }
      wasOwner = true;
      return new Promise<void>((resolve) => {
        releaseLock = resolve;
        becomeOwner();
      });
    };
    const request = ifAvailable
      ? locks.request(LOCK_NAME, { mode: 'exclusive', ifAvailable: true }, granted)
      : locks.request(LOCK_NAME, { mode: 'exclusive' }, granted);
    request.then(
      () => {
        if (wasOwner && !stopped) requestLock(false); // handed over: queue again
      },
      () => {
        // The lock was lost (the worker is going away); nothing to do.
      },
    );
  }

  function onMessage(msg: Msg): void {
    if (stopped) return;
    switch (msg.t) {
      case 'call': {
        if (role !== 'owner' || handingOver) return; // the caller resends when a new owner announces
        // A resend (the caller saw a new announcement) joins the first run instead of running again.
        const key = `${msg.from}:${msg.callId}`;
        let answer = answered.get(key);
        if (!answer) {
          answer = execute(msg.method, msg.args).then(
            (value): Msg => ({ t: 'answer', to: msg.from, callId: msg.callId, ok: true, value }),
            (error: unknown): Msg => ({ t: 'answer', to: msg.from, callId: msg.callId, ok: false, error: toWireError(error) }),
          );
          answered.set(key, answer);
          if (answered.size > ANSWER_CACHE_MAX) answered.delete(answered.keys().next().value as string);
        }
        void answer.then(post);
        return;
      }
      case 'answer': {
        if (msg.to !== id) return;
        const entry = pending.get(msg.callId);
        if (!entry) return; // already answered by an earlier owner
        pending.delete(msg.callId);
        if (msg.ok) entry.resolve(msg.value);
        else entry.reject(fromWireError(msg.error));
        return;
      }
      case 'change':
        if (role !== 'owner') deps.onChange(msg.change);
        return;
      case 'status':
        if (role !== 'owner') {
          knownStatus = msg.status;
          deps.onStatus({ ...msg.status, role });
        }
        return;
      case 'owner': {
        claims.delete(msg.from);
        if (role === 'owner') return;
        knownStatus = msg.status;
        deps.onStatus({ ...msg.status, role });
        if (!hidden) post({ t: 'claim', from: id });
        for (const callId of pending.keys()) dispatch(callId);
        return;
      }
      case 'who':
        if (role === 'owner' && !handingOver) post({ t: 'status', status: ownerStatus() });
        return;
      case 'claim':
        claims.add(msg.from);
        void maybeHandOver();
        return;
      case 'unclaim':
        claims.delete(msg.from);
        return;
    }
  }

  channel.addEventListener('message', (e) => {
    const data = e.data as Msg | null;
    if (data && typeof data === 'object' && 't' in data) onMessage(data);
  });

  deps.onStatus({ ...STARTING, role: null });
  if (!hidden) post({ t: 'claim', from: id });
  if (locks) requestLock(true);
  else becomeOwner();

  return {
    role: () => role,
    call,
    setHidden(next: boolean): Promise<void> {
      if (stopped || next === hidden) return Promise.resolve();
      hidden = next;
      if (role !== 'owner') {
        post(next ? { t: 'unclaim', from: id } : { t: 'claim', from: id });
        return Promise.resolve();
      }
      return maybeHandOver();
    },
    async stop(): Promise<void> {
      if (stopped) return;
      stopped = true;
      post({ t: 'unclaim', from: id });
      if (handoverPromise) await handoverPromise;
      if (opening) await opening.catch(() => undefined);
      await waitIdle(); // unbounded on purpose: the page is closing, so there is no next owner to unblock
      const h = handle;
      handle = null;
      if (h) await h.close().catch(() => undefined);
      const release = releaseLock;
      releaseLock = null;
      release?.();
      const error = new StoreError('unavailable', 'the store has stopped');
      for (const entry of pending.values()) entry.reject(error);
      pending.clear();
    },
  };
}
