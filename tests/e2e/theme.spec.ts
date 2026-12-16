import { expect, test, type Page } from '@playwright/test';

const KEY = 'swk-theme';
const LIGHT_CHROME = '#f4f1e8';
const DARK_CHROME = '#17111d';

type ThemeWrite = { value: string | null; old: string | null; readyState: string };

/** Records every write to html[data-theme], from before the first byte of the page is parsed. */
async function recordThemeWrites(page: Page) {
  await page.addInitScript(() => {
    const writes: unknown[] = [];
    (window as unknown as { __themeWrites: unknown[] }).__themeWrites = writes;
    new MutationObserver((records) => {
      for (const r of records) {
        const el = r.target as Element;
        writes.push({
          value: el.getAttribute('data-theme'),
          old: r.oldValue,
          readyState: document.readyState,
        });
      }
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-theme'],
      attributeOldValue: true,
    });
  });
}

async function themeWrites(page: Page): Promise<ThemeWrite[]> {
  return page.evaluate(() => (window as unknown as { __themeWrites: ThemeWrite[] }).__themeWrites);
}

/** Resolves once React has taken over the document and had a couple of frames to touch it. */
async function waitForHydration(page: Page) {
  await page.waitForFunction(() => Object.keys(document).some((k) => k.startsWith('__reactContainer')));
  await page.evaluate(
    () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
  );
}

function watchConsole(page: Page) {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    // Designed behavior: when OPFS is unavailable (WebKit sometimes says so), the store falls back to IndexedDB and warns.
    if (m.type() === 'warning' && /^\[store\] OPFS storage unavailable, trying IndexedDB/.test(m.text())) return;
    problems.push(`${m.type()}: ${m.text()}`);
  });
  return problems;
}

const root = (page: Page) => page.locator('html');
const chrome = (page: Page) => page.locator('meta[name="theme-color"]');

test.describe('stored preference', () => {
  test('dark is applied while the page is still loading and never rewritten (no flash)', async ({ page }) => {
    const problems = watchConsole(page);
    await page.addInitScript((key) => localStorage.setItem(key, 'dark'), KEY);
    await recordThemeWrites(page);
    await page.goto('/');
    await waitForHydration(page);

    await expect(root(page)).toHaveAttribute('data-theme', 'dark');
    await expect(chrome(page)).toHaveAttribute('content', DARK_CHROME);
    await expect(chrome(page)).toHaveCount(1);

    // One write by the boot script, before parsing finished, and nothing after (React left it alone).
    expect(await themeWrites(page)).toEqual([{ value: 'dark', old: null, readyState: 'loading' }]);
    expect(problems).toEqual([]);
  });

  test('light wins over a dark OS', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript((key) => localStorage.setItem(key, 'light'), KEY);
    await recordThemeWrites(page);
    await page.goto('/');
    await waitForHydration(page);

    await expect(root(page)).toHaveAttribute('data-theme', 'light');
    await expect(chrome(page)).toHaveAttribute('content', LIGHT_CHROME);
    expect(await themeWrites(page)).toEqual([{ value: 'light', old: null, readyState: 'loading' }]);
  });

  test('an unknown stored value behaves like system', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await page.addInitScript((key) => localStorage.setItem(key, 'nonsense'), KEY);
    await page.goto('/');
    await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  });
});

test.describe('nothing stored, OS is dark', () => {
  test.use({ colorScheme: 'dark' });

  test('follows the OS without a flash', async ({ page }) => {
    const problems = watchConsole(page);
    await recordThemeWrites(page);
    await page.goto('/');
    await waitForHydration(page);

    await expect(root(page)).toHaveAttribute('data-theme', 'dark');
    await expect(chrome(page)).toHaveAttribute('content', DARK_CHROME);
    expect(await themeWrites(page)).toEqual([{ value: 'dark', old: null, readyState: 'loading' }]);
    expect(problems).toEqual([]);
  });
});

test.describe('nothing stored, OS is light', () => {
  test.use({ colorScheme: 'light' });

  test('follows the OS', async ({ page }) => {
    await page.goto('/');
    await expect(root(page)).toHaveAttribute('data-theme', 'light');
    await expect(chrome(page)).toHaveAttribute('content', LIGHT_CHROME);
  });
});

test('system preference follows later OS changes, and survives hydration', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  await waitForHydration(page);
  await expect(root(page)).toHaveAttribute('data-theme', 'light');

  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(root(page)).toHaveAttribute('data-theme', 'dark');
  await expect(chrome(page)).toHaveAttribute('content', DARK_CHROME);

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(root(page)).toHaveAttribute('data-theme', 'light');
  await expect(chrome(page)).toHaveAttribute('content', LIGHT_CHROME);
});

test('an explicit preference ignores later OS changes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.addInitScript((key) => localStorage.setItem(key, 'light'), KEY);
  await page.goto('/');
  await waitForHydration(page);

  await page.emulateMedia({ colorScheme: 'dark' });
  // Wait until the browser reports the change (the listener fires with it), then a frame, so the
  // assertion below runs after the (ignored) change event rather than before it.
  await page.waitForFunction(() => matchMedia('(prefers-color-scheme: dark)').matches);
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => done())));
  await expect(root(page)).toHaveAttribute('data-theme', 'light');
});

test.describe('localStorage throws (Safari private mode, storage blocked)', () => {
  for (const scheme of ['dark', 'light'] as const) {
    test(`falls back to the ${scheme} OS scheme with no error`, async ({ page }) => {
      const problems = watchConsole(page);
      await page.emulateMedia({ colorScheme: scheme });
      await page.addInitScript(() => {
        Storage.prototype.getItem = () => {
          throw new DOMException('The operation is insecure.', 'SecurityError');
        };
      });
      await page.goto('/');
      await waitForHydration(page);

      await expect(root(page)).toHaveAttribute('data-theme', scheme);
      expect(problems).toEqual([]);
    });
  }
});
