import { v7 } from 'uuid';
import { localDay } from '../day';
import type { EventType, PayloadOf, StoredEvent, WireEvent } from '../events';
import { visibleEvents } from '../log';
import type { CatalogIndex, ViewContext, ViewDef } from '../views/define';

const BASE_AT = 1767268800000; // 2026-01-01 12:00 UTC
const STEP_MS = 60_000;

let callIndex = 0;
const seqByDevice = new Map<string, number>();

/** Restarts the counters behind `ev()`. Call it in `beforeEach`. */
export function resetFixtures(): void {
  callIndex = 0;
  seqByDevice.clear();
}

/** A deterministic v7 ID: the counter `n` fills the random bytes, so IDs differ and ascend with it. */
function fixtureId(at: number, n: number): string {
  const random = new Uint8Array(16);
  for (let i = 0; i < 16; i++) random[i] = (n * 31 + i * 17 + 5) & 0xff;
  random[6] = (n >>> 24) & 0x7f;
  random[7] = (n >>> 16) & 0xff;
  random[8] = (n >>> 8) & 0xff;
  random[9] = n & 0xff;
  return v7({ msecs: at, random });
}

/**
 * A stored event for tests. Each call steps `at` by a minute, uses device `dev-a`, takes the next
 * `seq` for that device, and gets a deterministic ID. An explicit `seq` also moves that device's
 * counter, so later defaults continue after it.
 */
export function ev<T extends EventType>(
  type: T,
  payload: PayloadOf<T>,
  opts: { at?: number; device?: string; seq?: number; id?: string; day?: string } = {},
): StoredEvent<T> {
  const index = callIndex++;
  const at = opts.at ?? BASE_AT + STEP_MS * index;
  const device = opts.device ?? 'dev-a';
  const seq = opts.seq ?? (seqByDevice.get(device) ?? 0) + 1;
  seqByDevice.set(device, Math.max(seqByDevice.get(device) ?? 0, seq));
  const event = {
    id: opts.id ?? fixtureId(at, index),
    device,
    seq,
    type,
    payload,
    at,
    day: opts.day ?? localDay(at, 'UTC'),
  };
  return event as StoredEvent<T>;
}

/** A seeded random number generator: each call returns a number in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const POOL_DEVICES = ['dev-a', 'dev-b', 'dev-c'] as const;
const POOL_EVENTS = 60;
const MAX_DRAW = 40;

function pickCount(random: () => number, max: number): number {
  return Math.floor(random() * (max + 1));
}

/** Takes `count` distinct items from `items` (a partial Fisher-Yates shuffle on a copy). */
function draw<T>(random: () => number, items: readonly T[], count: number): T[] {
  const copy = [...items];
  const take = Math.min(count, copy.length);
  for (let i = 0; i < take; i++) {
    const j = i + Math.floor(random() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy.slice(0, take);
}

/**
 * Two overlapping event lists drawn from one pool, for merge property tests. The pool spans three
 * devices with known-type events plus 0 to 4 resets; every event has its own ID and `(device, seq)`.
 * A and B each draw 0 to 40 pool events and 0 to 2 of its resets. Depends only on `seed`.
 */
export function randomEventSets(seed: number): { a: WireEvent[]; b: WireEvent[] } {
  const random = mulberry32(seed);
  const seqs: Record<string, number> = { 'dev-a': 0, 'dev-b': 0, 'dev-c': 0 };
  const regular: WireEvent[] = [];
  const resets: WireEvent[] = [];
  const resetCount = pickCount(random, 4);
  const resetSlots = new Set(draw(random, Array.from({ length: POOL_EVENTS + resetCount }, (_, i) => i), resetCount));
  let n = 0;

  for (let slot = 0; slot < POOL_EVENTS + resetCount; slot++) {
    const device = POOL_DEVICES[Math.floor(random() * POOL_DEVICES.length)]!;
    seqs[device] = seqs[device]! + 1;
    // Few distinct times, so ties on `at` exercise the ID tiebreak. The clock is unrelated to seq.
    const at = BASE_AT + Math.floor(random() * 12) * STEP_MS;
    const base = { id: fixtureId(at, ++n), device, seq: seqs[device]!, at, day: localDay(at, 'UTC') };
    if (resetSlots.has(slot)) {
      // Cutoffs are seq values already used on each device (this reset's own seq is not).
      const cutoff: Record<string, number> = {};
      for (const other of POOL_DEVICES) {
        const used = other === device ? seqs[other]! - 1 : seqs[other]!;
        if (used > 0 && random() < 0.6) cutoff[other] = 1 + Math.floor(random() * used);
      }
      resets.push({ ...base, type: 'reset', payload: { cutoff } });
      continue;
    }
    const lesson = `l${Math.floor(random() * 6)}`;
    const kind = Math.floor(random() * 3);
    if (kind === 0) regular.push({ ...base, type: 'lesson.done', payload: { lesson } });
    else if (kind === 1) {
      regular.push({ ...base, type: 'lesson.step', payload: { lesson, stepId: `s${Math.floor(random() * 5)}`, stepKind: 'read' } });
    } else {
      regular.push({ ...base, type: 'pref.example_lang', payload: { lang: ['pseudo', 'python', 'javascript', 'go'][Math.floor(random() * 4)] } });
    }
  }

  const build = (): WireEvent[] => {
    const picked = [...draw(random, regular, pickCount(random, MAX_DRAW)), ...draw(random, resets, pickCount(random, 2))];
    return draw(random, picked, picked.length);
  };
  return { a: build(), b: build() };
}

export const FIXTURE_CATALOG: CatalogIndex = {
  lessons: [
    { course: 'data-structures', unit: 'hash-maps', lesson: 'hm-1' },
    { course: 'data-structures', unit: 'hash-maps', lesson: 'hm-2' },
    { course: 'data-structures', unit: 'hash-maps', lesson: 'hm-3' },
    { course: 'data-structures', unit: 'linked-lists', lesson: 'll-1' },
    { course: 'data-structures', unit: 'linked-lists', lesson: 'll-2' },
  ],
};

/** Runs a view over events with the same filtering and sorting the worker uses. */
export function runView<R>(
  def: ViewDef<string, R>,
  events: readonly WireEvent[],
  ctx: Partial<{ now: number; today: string; catalog: CatalogIndex }> = {},
): R {
  const now = ctx.now ?? 1767355200000; // 2026-01-02 12:00 UTC
  const visible = visibleEvents(events);
  const full: ViewContext = {
    now,
    today: ctx.today ?? localDay(now, 'UTC'),
    catalog: ctx.catalog ?? FIXTURE_CATALOG,
    view: <T>(other: ViewDef<string, T>): T => other.compute(visible, full),
  };
  return def.compute(visible, full);
}
