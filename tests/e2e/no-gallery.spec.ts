import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

function* files(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) yield* files(p);
    else yield p;
  }
}

test('the production build has no gallery', async ({ request }) => {
  const res = await request.get('/gallery');
  expect(res.status()).toBe(404);
  const hits = [...files('.next/static')].filter((f) => readFileSync(f, 'utf8').includes('data-section'));
  expect(hits).toEqual([]);
});
