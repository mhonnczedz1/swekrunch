import { expect, test } from '@playwright/test';

test('design tokens, body font, and self-hosted fonts', async ({ page, baseURL }, testInfo) => {
  const dark = testInfo.project.name.endsWith('-dark');
  const requests: string[] = [];
  const fontResponses: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  page.on('response', (r) => {
    if (new URL(r.url()).pathname.endsWith('.woff2')) fontResponses.push(r.url());
  });

  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);

  const ink = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ink').trim());
  expect(ink).toBe(dark ? '#efdcbf' : '#1b2a8f');

  const body = await page.evaluate(() => {
    const s = getComputedStyle(document.body);
    return { size: s.fontSize, family: s.fontFamily };
  });
  expect(body.size).toBe('16px');
  expect(body.family).toMatch(/IBM[ _]Plex[ _]Sans/);

  expect(fontResponses.length).toBeGreaterThan(0);
  const origin = new URL(baseURL!).origin;
  const foreign = requests.filter((u) => !u.startsWith('data:') && !u.startsWith('blob:') && new URL(u).origin !== origin);
  expect(foreign).toEqual([]);
});
