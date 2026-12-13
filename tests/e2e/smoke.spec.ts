import { test, expect } from '@playwright/test';

test('the home page responds and shows the SWEKrunch heading', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('SWEKrunch');
});

test('the home page has the document title SWEKrunch', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('SWEKrunch');
});

test('the viewport meta extends into the safe areas', async ({ page }) => {
  await page.goto('/');
  const content = await page.locator('meta[name="viewport"]').getAttribute('content');
  expect(content).toContain('viewport-fit=cover');
  expect(content).toContain('width=device-width');
  expect(content).toContain('initial-scale=1');
});
