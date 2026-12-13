import { test, expect } from '@playwright/test';

test('the home page responds and shows the SWEKrunch heading', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveText('SWEKrunch');
});
