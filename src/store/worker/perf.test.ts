// @vitest-environment node
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { beforeAll, describe, expect, test } from 'vitest';
import { newEventId } from '../events';
import { makeCatalog, makeLoad } from '../testing/fixtures';
import { VIEWS } from '../views';
import { StoreCore } from './core';
import { createViewCache } from './view-cache';

let sqlite3: Awaited<ReturnType<typeof sqlite3InitModule>>;
beforeAll(async () => {
  sqlite3 = await sqlite3InitModule();
}, 30_000);

describe('fixtures', () => {
  test('makeLoad is deterministic and sized', () => {
    const first = makeLoad(10000, 1);
    expect(first).toHaveLength(10000);
    expect(JSON.stringify(makeLoad(10000, 1))).toBe(JSON.stringify(first));
  }, 30_000);
  test('makeCatalog groups 5 lessons per unit', () => {
    const catalog = makeCatalog(200);
    expect(catalog.lessons).toHaveLength(200);
    expect(new Set(catalog.lessons.map((l) => l.unit)).size).toBe(40);
  });
});

describe('performance', () => {
  test('one append plus every view stays under 10 ms at 10,000 events', async () => {
    const catalog = makeCatalog(200);
    const core = StoreCore.open(new sqlite3.oo1.DB(':memory:'));
    await core.merge(makeLoad(10000, 1, catalog), 'import');
    const now = Date.UTC(2026, 5, 1);
    const cache = createViewCache({ core, views: VIEWS, catalog, now: () => now, timeZone: 'UTC' });
    let n = 0;
    const round = async (): Promise<number> => {
      const start = performance.now();
      const at = now + ++n;
      await core.append({
        id: newEventId(at),
        type: 'lesson.step',
        payload: { lesson: `l${(n % 200) + 1}`, stepId: `s${n}`, stepKind: 'read' },
        at,
        day: '2026-06-01',
      });
      for (const view of VIEWS) cache.query(view.name);
      return performance.now() - start;
    };
    await round();
    const times: number[] = [];
    for (let i = 0; i < 9; i++) times.push(await round());
    const median = [...times].sort((a, b) => a - b)[4]!;
    expect(median, JSON.stringify(cache.timings())).toBeLessThan(10);
  }, 60_000); // the 10,000-event load takes seconds on a busy machine; only the rounds are timed
});
