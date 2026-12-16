import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const UNIT = 'hash-maps';
const LESSON = 'collisions-and-load-factor';

async function open(page: Page): Promise<void> {
  await page.goto('/');
  await page.waitForFunction(() => window.__swkStore?.getStatus().state === 'ready', null, { timeout: 15_000 });
  await expect(page.locator(`section[data-unit="${UNIT}"]`)).toBeVisible();
}

const button = (page: Page, lesson = LESSON) => page.locator(`section[data-unit="${UNIT}"] button[data-lesson="${lesson}"]`);

/** Appends through the page's store, the same way the lesson player does. */
async function append(page: Page, type: 'lesson.step' | 'lesson.done'): Promise<void> {
  await page.evaluate(
    async ([t, lesson]) => {
      const event =
        t === 'lesson.step'
          ? { type: 'lesson.step' as const, payload: { lesson, stepId: 'hook', stepKind: 'hook' } }
          : { type: 'lesson.done' as const, payload: { lesson } };
      await window.__swkStore!.append(event);
    },
    [type, LESSON] as const,
  );
}

test('the real Hash Maps island is here, with every lesson not started and no console errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await expect(page.locator(`section[data-unit="${UNIT}"]`)).toHaveAttribute('data-here', 'true');
  const buttons = page.locator(`section[data-unit="${UNIT}"] button[data-lesson]`);
  expect(await buttons.count()).toBeGreaterThanOrEqual(3);
  for (const state of await buttons.evaluateAll((els) => els.map((e) => e.getAttribute('data-state')))) expect(state).toBe('not-started');
  await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  expect(errors).toEqual([]);
});

// The animate-once assertions (the building rises as it becomes built, and not again after a reload)
// arrive with islands Task 9 (earned-change animations).
test('appending lesson events changes the building state without a reload', async ({ page }) => {
  await open(page);
  await append(page, 'lesson.step');
  await expect(button(page)).toHaveAttribute('data-state', 'in-progress');
  await append(page, 'lesson.done');
  await expect(button(page)).toHaveAttribute('data-state', 'built');
});

test('a reload, or leaving and coming back, keeps the built state', async ({ page }) => {
  await open(page);
  await append(page, 'lesson.done');
  await expect(button(page)).toHaveAttribute('data-state', 'built');
  await page.reload();
  await page.waitForFunction(() => window.__swkStore?.getStatus().state === 'ready');
  await expect(button(page)).toHaveAttribute('data-state', 'built');
  await page.goto('/courses');
  await page.goBack();
  await expect(button(page)).toHaveAttribute('data-state', 'built');
});

test('an event appended in a second tab updates this tab', async ({ page, context }) => {
  await open(page);
  const other = await context.newPage();
  await other.goto('/');
  await other.waitForFunction(() => window.__swkStore?.getStatus().state === 'ready', null, { timeout: 15_000 });
  await append(other, 'lesson.step');
  await expect(button(page)).toHaveAttribute('data-state', 'in-progress');
  await append(other, 'lesson.done');
  await expect(button(page)).toHaveAttribute('data-state', 'built');
});

test('tapping a building opens its popover', async ({ page }) => {
  await open(page);
  await button(page).click();
  await expect(page.getByRole('dialog')).toBeVisible();
});
