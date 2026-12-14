// @vitest-environment node
import { beforeEach, describe, expect, test } from 'vitest';
import { compareEvents, effectiveCutoff, isHidden, unionById, visibleEvents } from './log';
import { parseWire } from './events';
import type { WireEvent } from './events';
import { FIXTURE_CATALOG, ev, mulberry32, randomEventSets, resetFixtures } from './testing/fixtures';

const T = 1767268800000;
const YEAR = 365 * 24 * 60 * 60 * 1000;
const ID_A = '019b7a00-0000-7000-8000-000000000001';
const ID_B = '019b7a00-0000-7000-8000-000000000002';

beforeEach(() => resetFixtures());

function resetEvent(cutoff: Record<string, number>, opts: Parameters<typeof ev>[2] = {}) {
  return ev('reset', { cutoff }, { device: 'dev-z', ...opts });
}

describe('compareEvents', () => {
  test('orders by at, then by id', () => {
    expect(compareEvents({ at: 1, id: 'b' }, { at: 2, id: 'a' })).toBeLessThan(0);
    expect(compareEvents({ at: 2, id: 'a' }, { at: 1, id: 'b' })).toBeGreaterThan(0);
    expect(compareEvents({ at: 1, id: 'a' }, { at: 1, id: 'b' })).toBeLessThan(0);
    expect(compareEvents({ at: 1, id: 'b' }, { at: 1, id: 'a' })).toBeGreaterThan(0);
    expect(compareEvents({ at: 1, id: 'a' }, { at: 1, id: 'a' })).toBe(0);
  });

  test('two events with the same at sort by id in visibleEvents', () => {
    const later = ev('lesson.done', { lesson: 'l1' }, { at: T, id: ID_B });
    const earlier = ev('lesson.done', { lesson: 'l2' }, { at: T, id: ID_A });
    expect(visibleEvents([later, earlier]).map((e) => e.id)).toEqual([ID_A, ID_B]);
  });
});

describe('effectiveCutoff', () => {
  test('takes the per-device maximum over every reset', () => {
    const resets = [resetEvent({ a: 3, b: 1 }), resetEvent({ a: 1, b: 4 })];
    expect(effectiveCutoff(resets)).toEqual({ a: 3, b: 4 });
  });

  test('ignores non-reset and invalid events, and is empty without resets', () => {
    expect(effectiveCutoff([])).toEqual({});
    expect(effectiveCutoff([ev('lesson.done', { lesson: 'l1' })])).toEqual({});
    const broken = { ...resetEvent({ a: 9 }), payload: { cutoff: 'nope' } } as WireEvent;
    expect(effectiveCutoff([broken])).toEqual({});
  });

  test('keeps a device named like an object prototype key', () => {
    const cutoff = effectiveCutoff([resetEvent(JSON.parse('{"__proto__": 3, "constructor": 2}'))]);
    expect(Object.hasOwn(cutoff, '__proto__')).toBe(true);
    expect(isHidden({ device: '__proto__', seq: 3 }, cutoff)).toBe(true);
    expect(isHidden({ device: 'toString', seq: 1 }, cutoff)).toBe(false);
  });
});

describe('isHidden', () => {
  test('hides seq at or below the device cutoff only', () => {
    const cutoff = { 'dev-a': 2 };
    expect(isHidden({ device: 'dev-a', seq: 1 }, cutoff)).toBe(true);
    expect(isHidden({ device: 'dev-a', seq: 2 }, cutoff)).toBe(true);
    expect(isHidden({ device: 'dev-a', seq: 3 }, cutoff)).toBe(false);
    expect(isHidden({ device: 'dev-b', seq: 1 }, cutoff)).toBe(false);
  });
});

describe('visibleEvents', () => {
  test('a reset hides events at or below its cutoff', () => {
    const events = [
      ev('lesson.done', { lesson: 'l1' }, { device: 'dev-a', seq: 1 }),
      ev('lesson.done', { lesson: 'l2' }, { device: 'dev-a', seq: 2 }),
      ev('lesson.done', { lesson: 'l3' }, { device: 'dev-a', seq: 3 }),
      resetEvent({ 'dev-a': 2 }),
    ];
    const seqs = visibleEvents(events).map((e) => e.seq);
    expect(seqs).toEqual([3]);
  });

  test('a device the reset did not know stays visible', () => {
    const events = [
      ev('lesson.done', { lesson: 'l1' }, { device: 'dev-b', seq: 1 }),
      resetEvent({ 'dev-a': 5 }),
    ];
    expect(visibleEvents(events).map((e) => e.device)).toEqual(['dev-b']);
  });

  test('the clock does not matter, only seq', () => {
    const events = [
      ev('lesson.done', { lesson: 'early' }, { device: 'dev-a', seq: 6, at: T - YEAR }),
      ev('lesson.done', { lesson: 'late' }, { device: 'dev-a', seq: 2, at: T + YEAR }),
      resetEvent({ 'dev-a': 5 }, { at: T }),
    ];
    const lessons = visibleEvents(events).map((e) => (e.payload as { lesson: string }).lesson);
    expect(lessons).toEqual(['early']);
  });

  test('reset events and unknown types never appear', () => {
    const unknown = { ...ev('lesson.done', { lesson: 'l1' }), type: 'future.thing' } as WireEvent;
    const events = [unknown, resetEvent({}), ev('lesson.done', { lesson: 'l2' })];
    const visible = visibleEvents(events);
    expect(visible).toHaveLength(1);
    expect(visible[0]?.type).toBe('lesson.done');
  });

  test('invalid events are dropped', () => {
    const badPayload = { ...ev('lesson.done', { lesson: 'l1' }), payload: { lesson: 5 } } as WireEvent;
    const badEnvelope = { ...ev('lesson.done', { lesson: 'l2' }), id: 'not-a-uuid' } as WireEvent;
    const good = ev('lesson.done', { lesson: 'l3' });
    expect(visibleEvents([badPayload, badEnvelope, good])).toEqual([good]);
  });

  test('resets apply wherever they sit in the list, from any device, and invalid resets hide nothing', () => {
    const a1 = ev('lesson.done', { lesson: 'a1' }, { device: 'dev-a', seq: 1 });
    const a2 = ev('lesson.done', { lesson: 'a2' }, { device: 'dev-a', seq: 2 });
    const a3 = ev('lesson.done', { lesson: 'a3' }, { device: 'dev-a', seq: 3 });
    const b1 = ev('lesson.done', { lesson: 'b1' }, { device: 'dev-b', seq: 1 });
    const b2 = ev('lesson.done', { lesson: 'b2' }, { device: 'dev-b', seq: 2 });
    const firstReset = ev('reset', { cutoff: { 'dev-a': 2 } }, { device: 'dev-c', seq: 1 });
    const secondReset = ev('reset', { cutoff: { 'dev-b': 1 } }, { device: 'dev-a', seq: 4 });
    const invalidReset = {
      ...ev('reset', { cutoff: { 'dev-a': 99, 'dev-b': 99 } }, { device: 'dev-c', seq: 2 }),
      id: 'not-a-uuid',
    } as WireEvent;
    const badPayloadReset = {
      ...ev('reset', { cutoff: {} }, { device: 'dev-c', seq: 3 }),
      payload: { cutoff: { 'dev-a': 99, 'dev-b': -1 } },
    } as WireEvent;
    const visible = visibleEvents([
      firstReset,
      invalidReset,
      a1,
      b1,
      a2,
      badPayloadReset,
      b2,
      a3,
      secondReset,
    ]);
    expect(new Set(visible.map((e) => e.id))).toEqual(new Set([a3.id, b2.id]));
    expect(visible).toHaveLength(2);
  });

  test('sorts by at, then id, and accepts any iterable', () => {
    const a = ev('lesson.done', { lesson: 'a' }, { at: T + 2000 });
    const b = ev('lesson.done', { lesson: 'b' }, { at: T + 1000 });
    expect(visibleEvents(new Set([a, b])).map((e) => e.id)).toEqual([b.id, a.id]);
  });
});

describe('unionById', () => {
  test('the first copy of each id wins', () => {
    const first = ev('lesson.done', { lesson: 'first' }, { id: ID_A });
    const second = ev('lesson.done', { lesson: 'second' }, { id: ID_A });
    const other = ev('lesson.done', { lesson: 'other' }, { id: ID_B });
    expect(unionById([first], [second, other])).toEqual([first, other]);
    expect(unionById([second], [first])).toEqual([second]);
  });

  test('with no lists it returns an empty list', () => {
    expect(unionById()).toEqual([]);
  });
});

describe('merge properties over random event sets', () => {
  test('union order and repeats do not change the visible events', { timeout: 30_000 }, () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { a, b } = randomEventSets(seed);
      expect(visibleEvents(unionById(a, b)), `seed ${seed}: commutative`).toEqual(
        visibleEvents(unionById(b, a)),
      );
      expect(unionById(a, a), `seed ${seed}: idempotent`).toEqual(unionById(a));
      expect(visibleEvents(unionById(unionById(a, b), b)), `seed ${seed}: re-merge`).toEqual(
        visibleEvents(unionById(a, b)),
      );
    }
  });
});

describe('visibleEvents against an independent oracle', () => {
  test('matches a plain-loop computation over seeds 1 to 200', { timeout: 30_000 }, () => {
    let hidden = 0;
    let shown = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { a, b } = randomEventSets(seed);
      const merged = unionById(a, b);
      // Oracle: plain loops only, no helpers from log.ts.
      const maxSeq: Record<string, number> = {};
      for (const e of merged) {
        if (e.type !== 'reset') continue;
        const parsed = parseWire(e);
        if (!parsed.ok) continue;
        const cutoff = (e.payload as { cutoff: Record<string, number> }).cutoff;
        for (const device of Object.keys(cutoff)) {
          if (maxSeq[device] === undefined || cutoff[device]! > maxSeq[device]!) {
            maxSeq[device] = cutoff[device]!;
          }
        }
      }
      const expected: WireEvent[] = [];
      for (const e of merged) {
        const parsed = parseWire(e);
        if (!parsed.ok || !parsed.known || e.type === 'reset') continue;
        if (maxSeq[e.device] !== undefined && e.seq <= maxSeq[e.device]!) {
          hidden++;
          continue;
        }
        expected.push(e);
      }
      expected.sort((x, y) => {
        if (x.at !== y.at) return x.at - y.at;
        return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
      });
      shown += expected.length;
      expect(visibleEvents(merged), `seed ${seed}`).toEqual(expected);
    }
    // The oracle must exercise both outcomes.
    expect(hidden).toBeGreaterThan(0);
    expect(shown).toBeGreaterThan(0);
  });
});

describe('fixtures', () => {
  test('randomEventSets is deterministic per seed', () => {
    expect(JSON.stringify(randomEventSets(7))).toBe(JSON.stringify(randomEventSets(7)));
    expect(JSON.stringify(randomEventSets(7))).not.toBe(JSON.stringify(randomEventSets(8)));
  });

  test('randomEventSets does not depend on ev() calls made before it', () => {
    const before = JSON.stringify(randomEventSets(7));
    ev('lesson.done', { lesson: 'x' });
    ev('lesson.done', { lesson: 'y' });
    expect(JSON.stringify(randomEventSets(7))).toBe(before);
  });

  test('randomEventSets builds valid events with unique ids and (device, seq)', { timeout: 30_000 }, () => {
    for (let seed = 1; seed <= 200; seed++) {
      const { a, b } = randomEventSets(seed);
      expect(a.length).toBeLessThanOrEqual(42);
      expect(b.length).toBeLessThanOrEqual(42);
      for (const set of [a, b]) {
        const ids = set.map((e) => e.id);
        expect(new Set(ids).size, `seed ${seed}: ids unique within a set`).toBe(ids.length);
      }
      const byId = new Map(a.map((e) => [e.id, e]));
      for (const e of b) {
        const twin = byId.get(e.id);
        if (twin) expect(e, `seed ${seed}: a shared id is the same event`).toEqual(twin);
      }
      const all = unionById(a, b);
      const keys = new Set(all.map((e) => `${e.device}#${e.seq}`));
      expect(keys.size, `seed ${seed}`).toBe(all.length);
      for (const event of all) {
        const parsed = parseWire(event);
        expect(parsed.ok && parsed.known, `seed ${seed}: ${event.type}`).toBe(true);
      }
      for (const set of [a, b]) {
        expect(set.filter((e) => e.type === 'reset').length).toBeLessThanOrEqual(2);
      }
    }
  });

  test('over seeds 1 to 200, resets hide events in the sets', { timeout: 30_000 }, () => {
    let hiding = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const { a, b } = randomEventSets(seed);
      for (const set of [a, b]) {
        const cutoff = effectiveCutoff(set);
        if (set.some((e) => e.type !== 'reset' && isHidden(e, cutoff))) hiding++;
      }
    }
    expect(hiding).toBeGreaterThan(0);
  });

  test('ev defaults: stepped clock, dev-a, per-device seq, valid v7 id, UTC day', () => {
    const first = ev('lesson.done', { lesson: 'l1' });
    const second = ev('lesson.done', { lesson: 'l2' });
    const other = ev('lesson.done', { lesson: 'l3' }, { device: 'dev-b' });
    expect(first.at).toBe(T);
    expect(second.at).toBe(T + 60000);
    expect(first.device).toBe('dev-a');
    expect([first.seq, second.seq, other.seq]).toEqual([1, 2, 1]);
    expect(first.day).toBe('2026-01-01');
    expect(first.id).not.toBe(second.id);
    expect(parseWire(first).ok).toBe(true);
    resetFixtures();
    expect(ev('lesson.done', { lesson: 'l1' })).toEqual(first);
  });

  test('an explicit seq never lowers the device counter', () => {
    const seqs = [ev('lesson.done', { lesson: 'a' }), ev('lesson.done', { lesson: 'b' }), ev('lesson.done', { lesson: 'c' })].map((e) => e.seq);
    expect(seqs).toEqual([1, 2, 3]);
    expect(ev('lesson.done', { lesson: 'd' }, { seq: 1 }).seq).toBe(1);
    expect(ev('lesson.done', { lesson: 'e' }).seq).toBe(4);
    expect(ev('lesson.done', { lesson: 'f' }, { seq: 10 }).seq).toBe(10);
    expect(ev('lesson.done', { lesson: 'g' }).seq).toBe(11);
  });

  test('ev honours explicit options', () => {
    const e = ev('lesson.done', { lesson: 'l1' }, { at: T + YEAR, device: 'dev-q', seq: 9, id: ID_A, day: '2030-02-03' });
    expect(e).toMatchObject({ at: T + YEAR, device: 'dev-q', seq: 9, id: ID_A, day: '2030-02-03' });
  });

  test('mulberry32 is seeded, in [0, 1), and repeatable', () => {
    const one = mulberry32(42);
    const two = mulberry32(42);
    const values = Array.from({ length: 100 }, () => one());
    expect(values).toEqual(Array.from({ length: 100 }, () => two()));
    expect(values.every((v) => v >= 0 && v < 1)).toBe(true);
    expect(new Set(values).size).toBeGreaterThan(90);
  });

  test('FIXTURE_CATALOG lists the lessons in path order', () => {
    expect(FIXTURE_CATALOG.lessons).toEqual([
      { course: 'data-structures', unit: 'hash-maps', lesson: 'hm-1' },
      { course: 'data-structures', unit: 'hash-maps', lesson: 'hm-2' },
      { course: 'data-structures', unit: 'hash-maps', lesson: 'hm-3' },
      { course: 'data-structures', unit: 'linked-lists', lesson: 'll-1' },
      { course: 'data-structures', unit: 'linked-lists', lesson: 'll-2' },
    ]);
  });
});
