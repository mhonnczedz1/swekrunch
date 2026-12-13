import { expect, test } from '@playwright/test';

const ROUTES = [
  '/',
  '/courses',
  '/courses/data-structures',
  '/learn/data-structures/hash-maps/collisions-and-load-factor',
  '/review',
  '/diagnostic/data-structures/hash-maps',
  '/diagnostic/data-structures/all',
  '/daily',
  '/test-yourself',
  '/progress',
  '/cheat-sheet',
  '/faq',
  '/mock',
  '/mock/url-shortener',
  '/stories',
  '/settings',
  '/account',
];

const NOT_FOUND = [
  '/learn/data-structures/hash-maps/no-such-lesson',
  '/courses/nope',
  '/mock/nope',
  '/diagnostic/data-structures/nope',
  '/learn/data-structures/hash-maps/nope',
];

for (const route of ROUTES) {
  test(`${route} renders one heading and the right nav`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);

    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator('h1')).toBeVisible();

    const wide = (page.viewportSize()?.width ?? 0) >= 900;
    // CSS locators for both navs: getByRole skips display:none elements, which would let a missing nav pass.
    const main = page.locator('nav[aria-label="Main"]');
    const tabs = page.locator('nav[aria-label="Tabs"]');
    await expect(main).toHaveCount(1);
    await expect(tabs).toHaveCount(1);
    if (wide) {
      await expect(main).toBeVisible();
      await expect(tabs).toBeHidden();
    } else {
      await expect(tabs).toBeVisible();
      await expect(main).toBeHidden();
    }
  });
}

for (const route of NOT_FOUND) {
  test(`${route} returns 404`, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(404);
  });
}

test('the main nav lists every destination in order', async ({ page }) => {
  await page.goto('/');
  // A CSS locator, so the check holds on phones where the Main nav is hidden.
  const links = page.locator('nav[aria-label="Main"] a');
  const expected: [string, string][] = [
    ['Path', '/'],
    ['Courses', '/courses'],
    ['Review', '/review'],
    ['Daily quiz', '/daily'],
    ['Test yourself', '/test-yourself'],
    ['Mock', '/mock'],
    ['Progress', '/progress'],
    ['Cheat sheet', '/cheat-sheet'],
    ['FAQ', '/faq'],
    ['Stories', '/stories'],
    ['Settings', '/settings'],
    ['Sign in to sync', '/account'],
  ];
  await expect(links).toHaveCount(expected.length);
  for (const [i, [name, href]] of expected.entries()) {
    await expect(links.nth(i)).toHaveText(name);
    await expect(links.nth(i)).toHaveAttribute('href', href);
  }
});

test('the current page is marked in the nav', async ({ page }) => {
  await page.goto('/courses');
  const wide = (page.viewportSize()?.width ?? 0) >= 900;
  const nav = page.getByRole('navigation', { name: wide ? 'Main' : 'Tabs' });
  await expect(nav.locator('[aria-current="page"]')).toHaveText('Courses');
});

test('on a phone the More disclosure reveals Settings', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 900, 'Tabs only show on phones');
  await page.goto('/');
  const tabs = page.getByRole('navigation', { name: 'Tabs' });
  const settings = tabs.getByRole('link', { name: 'Settings' });
  await expect(settings).toBeHidden();
  await tabs.getByText('More', { exact: true }).click();
  await expect(settings).toBeVisible();
  await expect(settings).toHaveAttribute('href', '/settings');
});

test('More closes after navigating to a link inside it', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 900, 'Tabs only show on phones');
  await page.goto('/');
  const tabs = page.getByRole('navigation', { name: 'Tabs' });
  await tabs.getByText('More', { exact: true }).click();
  await tabs.getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.locator('h1')).toHaveText('Settings');
  await expect(tabs.getByRole('link', { name: 'Settings' })).toBeHidden();
  await expect(tabs.locator('details')).not.toHaveAttribute('open', /.*/);
});

test('More opens and closes from the keyboard', async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? 0) >= 900, 'Tabs only show on phones');
  await page.goto('/');
  const tabs = page.getByRole('navigation', { name: 'Tabs' });
  const settings = tabs.getByRole('link', { name: 'Settings' });
  const summary = tabs.getByText('More', { exact: true });
  await summary.focus();
  await page.keyboard.press('Enter');
  await expect(settings).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(settings).toBeHidden();
});

test('the theme boot script runs in <head> before the body, with nothing blocking ahead of it but CSS', async ({
  request,
}) => {
  const html = await (await request.get('/')).text();
  const head = html.slice(html.indexOf('<head'), html.indexOf('</head>'));
  const script = html.indexOf('swk-theme');
  expect(script).toBeGreaterThan(html.indexOf('<head'));
  expect(script).toBeLessThan(html.indexOf('</head>'));
  expect(script).toBeLessThan(html.indexOf('<body'));

  // Next 16 hoists the stylesheet <link> ahead of the inline script. A stylesheet delays the script but
  // also delays first paint, so data-theme is still set before anything is painted. What must never
  // precede the script is an inline <style> or a script that blocks parsing.
  const before = head.slice(0, head.lastIndexOf('<script>', head.indexOf('swk-theme')));
  expect(before).not.toMatch(/<style[\s>]/);
  for (const tag of before.match(/<script[^>]*>/g) ?? []) {
    expect(tag, 'only async scripts may precede the boot script').toMatch(/\sasync(=|\s|>)/);
  }
});
