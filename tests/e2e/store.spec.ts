import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium, expect, test } from '@playwright/test';
import type { BrowserContext, Page, TestInfo } from '@playwright/test';

const CHROMIUM_PROJECTS = ['desktop', 'phone'];

function chromiumOnly(testInfo: TestInfo): void {
  test.skip(!CHROMIUM_PROJECTS.includes(testInfo.project.name), 'Chromium light projects only');
}

/** Collects page errors and console errors, so a spec can assert the run was clean. */
function watch(page: Page, problems: string[], testInfo: TestInfo): void {
  page.on('pageerror', (e) => {
    // WebKit reports Next's route prefetches, cancelled by a reload, as "Load failed". Not a store error.
    if (!(testInfo.project.name.includes('webkit') && e.message === 'Load failed')) problems.push(`pageerror: ${e.message}`);
  });
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push(`console.error: ${m.text()}`);
  });
}

async function open(page: Page, url = '/'): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => window.__swkStore?.getStatus().state === 'ready', null, { timeout: 15_000 });
}

const STEP = (n: number) => ({ type: 'lesson.step' as const, payload: { lesson: 'l1', stepId: `s${n}`, stepKind: 'read' } });

async function appendStep(page: Page, n: number): Promise<string> {
  return page.evaluate(async (event) => (await window.__swkStore!.append(event)).id, STEP(n));
}

async function unsyncedIds(page: Page): Promise<string[]> {
  return page.evaluate(async () => (await window.__swkStore!.listUnsynced()).map((e) => e.id));
}

test('survives a reload', async ({ page }, testInfo) => {
  const problems: string[] = [];
  watch(page, problems, testInfo);
  await open(page);
  const id = await appendStep(page, 1);
  await page.reload();
  await open(page);
  expect(await unsyncedIds(page)).toEqual([id]);
  expect(problems).toEqual([]);
});

test('Chromium uses OPFS', async ({ page }, testInfo) => {
  chromiumOnly(testInfo);
  await open(page);
  expect(await page.evaluate(() => window.__swkStore!.getStatus())).toMatchObject({
    state: 'ready',
    backend: 'opfs',
    usingFallback: false,
  });
});

test('forced fallback to IndexedDB survives a reload', async ({ page }, testInfo) => {
  const problems: string[] = [];
  watch(page, problems, testInfo);
  await page.addInitScript(() => localStorage.setItem('swk-store-force-backend', 'indexeddb'));
  await open(page);
  expect(await page.evaluate(() => window.__swkStore!.getStatus())).toMatchObject({
    state: 'ready',
    backend: 'indexeddb',
    usingFallback: true,
  });
  const id = await appendStep(page, 1);
  await page.reload();
  await open(page);
  expect(await unsyncedIds(page)).toEqual([id]);
  expect(problems).toEqual([]);
});

test('two tabs share one database', async ({ context }, testInfo) => {
  chromiumOnly(testInfo);
  const problems: string[] = [];
  const a = await context.newPage();
  const b = await context.newPage();
  watch(a, problems, testInfo);
  watch(b, problems, testInfo);
  await open(a);
  await open(b);
  await b.evaluate(() => {
    const seen: unknown[] = [];
    (window as unknown as { __seen: unknown[] }).__seen = seen;
    window.__swkStore!.subscribe((c) => seen.push(c));
  });

  await appendStep(a, 1);
  // B has not appended yet, so this change can only be the one forwarded from A.
  await expect
    .poll(() =>
      b.evaluate(() =>
        (window as unknown as { __seen: { kind: string }[] }).__seen.filter((c) => c.kind === 'append').length,
      ),
    )
    .toBe(1);
  await appendStep(b, 2);
  expect(await unsyncedIds(a)).toHaveLength(2);
  expect(await unsyncedIds(b)).toHaveLength(2);

  await a.close();
  await appendStep(b, 3);
  const c = await context.newPage();
  watch(c, problems, testInfo);
  await open(c);
  expect(await unsyncedIds(c)).toHaveLength(3);
  expect(problems).toEqual([]);
});

test('a view queried in one tab sees the other tab\'s append', async ({ context }, testInfo) => {
  chromiumOnly(testInfo);
  const problems: string[] = [];
  const a = await context.newPage();
  const b = await context.newPage();
  watch(a, problems, testInfo);
  watch(b, problems, testInfo);
  await open(a);
  await open(b);
  await appendStep(a, 1);
  const summary = await b.evaluate(() => window.__swkStore!.query('summary'));
  expect(summary.events).toBe(1);
  expect(problems).toEqual([]);
});

test('a hidden owner hands over to a visible tab', async ({ context }, testInfo) => {
  chromiumOnly(testInfo);
  const problems: string[] = [];
  const a = await context.newPage();
  watch(a, problems, testInfo);
  await open(a);
  const b = await context.newPage();
  watch(b, problems, testInfo);
  await open(b);
  for (const p of [a, b]) expect(await p.evaluate(() => document.visibilityState)).toBe('visible');
  expect((await a.evaluate(() => window.__swkStore!.getStatus())).role).toBe('owner');

  await a.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect
    .poll(() => b.evaluate(() => window.__swkStore!.getStatus().role), { timeout: 5000 })
    .toBe('owner');
  await expect
    .poll(() => a.evaluate(() => window.__swkStore!.getStatus().role), { timeout: 5000 })
    .toBe('forwarder');
  for (const p of [a, b]) {
    await expect.poll(() => p.evaluate(() => window.__swkStore!.getStatus().backend), { timeout: 5000 }).toBe('opfs');
  }
  await appendStep(a, 1);
  expect(await unsyncedIds(a)).toHaveLength(1);
  expect(await unsyncedIds(b)).toHaveLength(1);
  expect(problems).toEqual([]);
});

test('data survives a browser restart', async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'desktop', 'desktop project only');
  const baseURL = testInfo.project.use.baseURL!;
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swk-store-profile-'));
  let context: BrowserContext | null = null;
  try {
    context = await chromium.launchPersistentContext(dir, {});
    let page = await context.newPage();
    await open(page, `${baseURL}/`);
    const id = await appendStep(page, 1);
    await context.close();
    context = await chromium.launchPersistentContext(dir, {});
    page = await context.newPage();
    await open(page, `${baseURL}/`);
    expect(await unsyncedIds(page)).toEqual([id]);
  } finally {
    await context?.close().catch(() => undefined);
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the lessons view resumes on a stepped lesson', async ({ page }, testInfo) => {
  const problems: string[] = [];
  watch(page, problems, testInfo);
  await open(page);
  await page.evaluate(() =>
    window.__swkStore!.append({
      type: 'lesson.step',
      payload: { lesson: 'collisions-and-load-factor', stepId: 's1', stepKind: 'read' },
    }),
  );
  const lessons = await page.evaluate(() => window.__swkStore!.query('lessons'));
  expect(lessons.upNext).toEqual({ lesson: 'collisions-and-load-factor', reason: 'resume' });
  expect(problems).toEqual([]);
});
