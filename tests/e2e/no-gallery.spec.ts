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

test('the production build has no engine lab', async ({ request }) => {
  const res = await request.get('/dev/engine');
  expect(res.status()).toBe(404);
  const hits = [...files('.next/static')].filter((f) => readFileSync(f, 'utf8').includes('data-engine-lab'));
  expect(hits).toEqual([]);
});

test('the production build has no puzzle lab', async ({ request }) => {
  const res = await request.get('/dev/puzzle');
  expect(res.status()).toBe(404);
  const hits = [...files('.next/static')].filter((f) => readFileSync(f, 'utf8').includes('data-puzzle-lab'));
  expect(hits).toEqual([]);
});

test('the production build has no lesson lab', async ({ request }) => {
  const res = await request.get('/dev/lesson');
  expect(res.status()).toBe(404);
  const hits = [...files('.next/static')].filter((f) => readFileSync(f, 'utf8').includes('data-lesson-lab'));
  expect(hits).toEqual([]);
});

test('the production build has no cheat sheet lab', async ({ request }) => {
  const res = await request.get('/dev/cheat-sheet');
  expect(res.status()).toBe(404);
  const hits = [...files('.next/static')].filter((f) => readFileSync(f, 'utf8').includes('data-cheat-lab'));
  expect(hits).toEqual([]);
});
