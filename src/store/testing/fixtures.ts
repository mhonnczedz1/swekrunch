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

/** Course `perf` with units of 5 lessons: `u1` holds `l1` to `l5`, `u2` holds `l6` to `l10`, and so on. */
export function makeCatalog(lessonCount: number): CatalogIndex {
  return {
    lessons: Array.from({ length: lessonCount }, (_, i) => ({
      course: 'perf',
      unit: `u${Math.floor(i / 5) + 1}`,
      lesson: `l${i + 1}`,
    })),
  };
}

const DAY_MS = 86_400_000;

/**
 * A deterministic load for the performance checks: 2 devices, `at` spread over 120 days, mostly
 * lesson steps, lessons cycling over the catalog plus 30 IDs that are not in it, and one `reset` at
 * the midpoint covering the first 10% of `dev-a`.
 */
export function makeLoad(count: number, seed: number, catalog: CatalogIndex = FIXTURE_CATALOG): WireEvent[] {
  const random = mulberry32(seed);
  const lessons = [...catalog.lessons.map((l) => l.lesson), ...Array.from({ length: 30 }, (_, i) => `ghost-${i}`)];
  const devices = ['dev-a', 'dev-b'] as const;
  const seqs: Record<string, number> = { 'dev-a': 0, 'dev-b': 0 };
  const midpoint = Math.floor(count / 2);
  const events: WireEvent[] = [];
  let devAAtMidpoint = 0;
  for (let i = 0; i < midpoint; i++) if (i % 2 === 0) devAAtMidpoint++;
  for (let i = 0; i < count; i++) {
    const device = devices[i % 2]!;
    seqs[device] = seqs[device]! + 1;
    const at = BASE_AT + Math.floor((i / count) * 120 * DAY_MS) + Math.floor(random() * 1000);
    const base = { id: fixtureId(at, i + 1), device, seq: seqs[device]!, at, day: localDay(at, 'UTC') };
    const lesson = lessons[i % lessons.length]!;
    if (i === midpoint) {
      events.push({ ...base, type: 'reset', payload: { cutoff: { 'dev-a': Math.max(0, Math.floor(devAAtMidpoint / 10)) } } });
      continue;
    }
    const r = random();
    const n = i % 7;
    if (r < 0.6) events.push({ ...base, type: 'lesson.step', payload: { lesson, stepId: `s${n}`, stepKind: 'read' } });
    else if (r < 0.75) events.push({ ...base, type: 'active', payload: { where: 'lesson', itemId: lesson, seconds: 1 + (i % 60) } });
    else if (r < 0.85) {
      events.push({ ...base, type: 'lesson.check', payload: { lesson, checkId: `c${n}`, correct: i % 3 !== 0, attempt: 1, again: false } });
    } else if (r < 0.9) {
      events.push({ ...base, type: 'review.item', payload: { lesson, itemId: `c${n}`, result: i % 4 === 0 ? 'again' : 'good', hintsUsed: 0, revealed: false } });
    } else if (r < 0.95) {
      events.push({ ...base, type: 'quiz.answer', payload: { quizId: `q${i % 20}`, questionId: `qq${n}`, lesson, response: true, correct: i % 2 === 0 } });
    } else {
      const k = i % 4;
      if (k === 0) events.push({ ...base, type: 'lesson.done', payload: { lesson } });
      else if (k === 1) {
        events.push({ ...base, type: 'lesson.puzzle', payload: { lesson, puzzleId: `p${n}`, correct: true, attempt: 1, hintsUsed: 0, revealed: false } });
      } else if (k === 2) events.push({ ...base, type: 'lesson.probe', payload: { lesson, probeId: `pr${n}`, rating: 'nailed' } });
      else events.push({ ...base, type: 'heuristic.saved', payload: { lesson, ruleId: `r${n}` } });
    }
  }
  return events;
}
