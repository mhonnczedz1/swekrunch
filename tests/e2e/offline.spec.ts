import { expect, test } from '@playwright/test';
import type { BrowserContext, Page, TestInfo } from '@playwright/test';
import { ROUTES } from './route-list';

// WebKit in Playwright doesn't run service workers reliably, so iOS offline is checked by hand on a device.
const CHROMIUM_PROJECTS = ['desktop', 'phone'];

test.beforeEach(({}, testInfo: TestInfo) => {
  test.skip(!CHROMIUM_PROJECTS.includes(testInfo.project.name), 'Chromium light projects only');
});

/** Installs a listener before the page scripts run, so PRECACHE_DONE is never missed. */
async function trackPrecache(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    (window as unknown as { __precacheDone: boolean }).__precacheDone = false;
    navigator.serviceWorker?.addEventListener('message', (e) => {
      if (e.data?.type === 'PRECACHE_DONE') (window as unknown as { __precacheDone: boolean }).__precacheDone = true;
    });
  });
}

async function precached(page: Page): Promise<void> {
  // The worker may finish before or after this page's listener; ask the cache as well.
  await page.waitForFunction(
    async () => {
      if ((window as unknown as { __precacheDone: boolean }).__precacheDone) return true;
      const reg = await navigator.serviceWorker.getRegistration();
      return !!reg?.active && (await caches.keys()).some((k) => k.includes('precache'));
    },
    null,
    { timeout: 30_000 },
  );
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 15_000 });
}

test('every route works offline after the first load, including routes never visited', async ({ page, context }) => {
  await trackPrecache(context);
  await page.goto('/');
  await precached(page);
  await context.setOffline(true);
  for (const route of ROUTES) {
    await page.goto(route);
    await expect(page.locator('h1'), route).toBeVisible({ timeout: 15_000 });
  }
});

test('a query string and a trailing slash load from cache offline', async ({ page, context }) => {
  await trackPrecache(context);
  await page.goto('/');
  await precached(page);
  await context.setOffline(true);
  await page.goto('/review?from=path');
  await expect(page.locator('h1')).toBeVisible();
  await page.goto('/faq/');
  await expect(page.locator('h1')).toBeVisible();
});

test('/api/* is never served from cache', async ({ page, context }) => {
  await trackPrecache(context);
  await page.goto('/');
  await precached(page);
  await context.setOffline(true);
  const failed = await page.evaluate(() =>
    fetch('/api/anything').then(
      () => false,
      () => true,
    ),
  );
  expect(failed).toBe(true);
  const keys = await page.evaluate(async () => {
    const urls: string[] = [];
    for (const name of await caches.keys()) {
      for (const req of await (await caches.open(name)).keys()) urls.push(req.url);
    }
    return urls;
  });
  expect(keys.filter((u) => u.includes('/api/'))).toEqual([]);
});

test('going offline before precaching finishes keeps the page usable, and the next online visit completes it', async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await trackPrecache(context);
  await page.goto('/');
  await context.setOffline(true);
  await expect(page.locator('h1')).toBeVisible();
  await page.waitForTimeout(500);
  await context.setOffline(false);
  await page.reload();
  await precached(page);
  await context.setOffline(true);
  await page.goto('/progress');
  await expect(page.locator('h1')).toBeVisible();
  expect(errors).toEqual([]);
});

test('the local store opens offline', async ({ page, context }) => {
  await trackPrecache(context);
  await page.goto('/');
  await precached(page);
  await context.setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.__swkStore?.getStatus().state === 'ready', null, { timeout: 20_000 });
  const id = await page.evaluate(
    async () =>
      (await window.__swkStore!.append({ type: 'lesson.step', payload: { lesson: 'l1', stepId: 's1', stepKind: 'read' } })).id,
  );
  expect(id).toBeTruthy();
});

test('the path home islands render offline after one online visit', async ({ page, context }) => {
  await trackPrecache(context);
  await page.goto('/');
  await expect(page.locator('section[data-unit="hash-maps"] button[data-lesson]').first()).toBeVisible({ timeout: 15_000 });
  const lessons = await page.locator('section[data-unit] button[data-lesson]').count();
  await precached(page);
  await context.setOffline(true);
  await page.reload();
  await expect(page.locator('section[data-unit="hash-maps"] button[data-lesson]')).toHaveCount(lessons, { timeout: 15_000 });
  await expect(page.locator('svg[data-rendered="true"]').first()).toBeAttached({ timeout: 15_000 });
});
