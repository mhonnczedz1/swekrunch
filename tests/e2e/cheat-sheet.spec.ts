import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

const UNIT = 'data-structures/hash-maps';
const COLLISIONS = 'collisions-and-load-factor';

async function open(page: Page, url: string): Promise<void> {
  await page.goto(url);
  await page.waitForFunction(() => window.__swkStore?.getStatus().state === 'ready', null, { timeout: 15_000 });
}

async function saveRule(page: Page, lesson: string, ruleId: string): Promise<void> {
  await page.evaluate((payload) => window.__swkStore!.append({ type: 'heuristic.saved', payload }), { lesson, ruleId });
}

test('empty state on a fresh profile links to the up-next lesson', async ({ page }) => {
  await open(page, '/cheat-sheet');
  await expect(page.getByRole('heading', { name: 'Cheat sheet', level: 1 })).toBeVisible();
  await expect(page.getByText('0 rules saved')).toBeVisible();
  const link = page.getByRole('link', { name: /^Start / });
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', /^\/learn\/data-structures\/hash-maps\//);
});

test('saved rules from the real content are listed, grouped, and searchable', async ({ page }) => {
  await open(page, '/cheat-sheet');
  await saveRule(page, COLLISIONS, 'resize-at-three-quarters');
  await saveRule(page, 'how-hashing-works', 'hash-then-mod');
  await saveRule(page, COLLISIONS, 'resize-at-three-quarters'); // saved twice: counted once
  await expect(page.getByText('2 rules saved')).toBeVisible();
  await expect(page.getByText('More than about 3/4 full? Grow the table.')).toBeVisible();
  await expect(page.getByText('Same key, same hash, then mod by the table size to pick the bucket.')).toBeVisible();
  const from = page.getByRole('link', { name: 'From Collisions and load factor' });
  await expect(from).toHaveAttribute('href', `/learn/${UNIT}/${COLLISIONS}`);
  await page.getByLabel('Search your rules').fill('grow');
  await expect(page.getByText('1 rule matches')).toBeVisible();
  await page.getByLabel('Search your rules').fill('zzzz');
  await expect(page.getByText('No rules match "zzzz".')).toBeVisible();
  expect(await page.evaluate(async () => ((await window.__swkStore!.query('cheatSheet')) as { rules: unknown[] }).rules.length)).toBe(2);
});

test('a rule saved for a lesson content does not have is left out', async ({ page }) => {
  await open(page, '/cheat-sheet');
  await saveRule(page, 'no-such-lesson', 'resize-at-three-quarters');
  await expect(page.getByText('0 rules saved')).toBeVisible();
});

// needs lesson-player Task 13: the lesson route is still a placeholder, so the Rule step cannot be played.
test.fixme('rule step to cheat sheet', async ({ page }) => {
  await open(page, `/learn/${UNIT}/${COLLISIONS}`);
  // Play to the Rule step, then:
  await page.goto('/cheat-sheet');
  await expect(page.getByRole('link', { name: 'From Collisions and load factor' })).toBeVisible();
  expect(await page.evaluate(async () => ((await window.__swkStore!.query('cheatSheet')) as { rules: unknown[] }).rules.length)).toBe(1);
});
