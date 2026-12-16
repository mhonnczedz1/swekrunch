import { expect, test } from '@playwright/test';
import { listLessonParams } from '../../src/content/catalog';
import { makeLoad } from '../../src/store/testing/fixtures';
import { buildExport } from '../../src/store/transfer';

test('10,000 events: one append plus every view stays under 25 ms', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'phone project only');
  const text = JSON.stringify(buildExport(makeLoad(10000, 1, { lessons: listLessonParams() }), 'perf', Date.now()));
  await page.goto('/');
  await page.waitForFunction(() => window.__swkStore?.getStatus().state === 'ready', null, { timeout: 15_000 });
  const result = await page.evaluate(async (t) => {
    const store = window.__swkStore!;
    await store.importMerge(new Blob([t], { type: 'application/json' }));
    const names = Object.keys(await store.viewTimings()) as Parameters<typeof store.query>[0][];
    let n = 0;
    const round = async (): Promise<number> => {
      const start = performance.now();
      await store.append({ type: 'lesson.step', payload: { lesson: 'collisions-and-load-factor', stepId: `p${++n}`, stepKind: 'read' } });
      for (const name of names) await store.query(name);
      return performance.now() - start;
    };
    await round();
    const times: number[] = [];
    for (let i = 0; i < 5; i++) times.push(await round());
    times.sort((a, b) => a - b);
    return { median: times[2]!, timings: await store.viewTimings() };
  }, text);
  expect(result.median, JSON.stringify(result.timings)).toBeLessThan(25);
});
