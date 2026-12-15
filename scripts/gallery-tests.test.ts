// @vitest-environment node
import { afterEach, describe, expect, test, vi } from 'vitest';
import { resolve } from 'node:path';
import { planGalleryRun } from './gallery-tests.mjs';
import { portsFor } from './ports.mjs';

async function loadConfig() {
  vi.resetModules();
  return (await import('../playwright.gallery.config')).default;
}

describe('planGalleryRun', () => {
  test('locally it leaves out screenshot tests and prints a note', () => {
    expect(planGalleryRun({ ci: false, args: ['buttons'] })).toEqual({
      playwrightArgs: ['--grep-invert', '@screenshot', 'buttons'],
      note: 'screenshots skipped: baselines are compared in CI only',
    });
  });

  test('in CI the args pass through unchanged', () => {
    expect(planGalleryRun({ ci: true, args: ['buttons', '--project=phone'] })).toEqual({
      playwrightArgs: ['buttons', '--project=phone'],
      note: null,
    });
  });

  test.each(['--update-snapshots', '-u'])('refuses %s locally', (flag) => {
    expect(() => planGalleryRun({ ci: false, args: [flag] })).toThrow(/Baselines come from CI/);
  });
});

describe('gallery playwright config', { timeout: 30_000 }, () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test('uses tests/gallery and the same projects as the app config', async () => {
    vi.stubEnv('SWK_PORT', '4555');
    const config = await loadConfig();
    const base = (await import('../playwright.config')).default;
    expect(config.testDir).toMatch(/tests\/gallery$/);
    expect(config.projects?.map((p) => p.name)).toEqual(base.projects?.map((p) => p.name));
    expect(config.projects).toHaveLength(6);
  });

  test('takes its port from the worktree block, 4174 in CI', async () => {
    vi.stubEnv('CI', 'true');
    vi.stubEnv('SWK_PORT', '');
    let config = await loadConfig();
    expect(config.use?.baseURL).toBe('http://127.0.0.1:4174');
    vi.stubEnv('CI', '');
    vi.stubEnv('SWK_PORT', '4555');
    config = await loadConfig();
    expect(config.use?.baseURL).toBe('http://127.0.0.1:4556');
    vi.stubEnv('SWK_PORT', '');
    // The config reads its own folder, so a checkout in a folder with no port block (a verify
    // worktree, say) must fail loudly instead of guessing a port. Both outcomes are asserted.
    const repoRoot = resolve(import.meta.dirname, '..');
    let expected: number | null = null;
    try {
      expected = portsFor(repoRoot, {}).gallery;
    } catch {
      expected = null;
    }
    if (expected === null) {
      await expect(loadConfig()).rejects.toThrow(/No port block/);
    } else {
      config = await loadConfig();
      expect(config.use?.baseURL).toBe(`http://127.0.0.1:${expected}`);
    }
  });

  test('never reuses a running server unless PW_REUSE=1', async () => {
    vi.stubEnv('SWK_PORT', '4555');
    vi.stubEnv('PW_REUSE', '');
    expect(((await loadConfig()).webServer as { reuseExistingServer: boolean }).reuseExistingServer).toBe(false);
    vi.stubEnv('PW_REUSE', '1');
    expect(((await loadConfig()).webServer as { reuseExistingServer: boolean }).reuseExistingServer).toBe(true);
  });
});
