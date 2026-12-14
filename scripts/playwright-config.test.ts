// @vitest-environment node
import { afterEach, describe, expect, test, vi } from 'vitest';

async function loadConfig() {
  vi.resetModules();
  return (await import('../playwright.config')).default;
}

describe('playwright webServer', { timeout: 30_000 }, () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // The config only needs a port here, so tests that don't check ports pin one and run from any folder.

  test('never reuses a running server unless PW_REUSE=1', async () => {
    vi.stubEnv('PW_REUSE', '');
    vi.stubEnv('CI', '');
    vi.stubEnv('SWK_PORT', '4555');
    const config = await loadConfig();
    expect((config.webServer as { reuseExistingServer: boolean }).reuseExistingServer).toBe(false);
  });

  test('SWK_PORT overrides the port, and CI uses 4173', async () => {
    vi.stubEnv('CI', '');
    vi.stubEnv('SWK_PORT', '4555');
    let config = await loadConfig();
    expect(config.use?.baseURL).toBe('http://127.0.0.1:4555');
    expect((config.webServer as { command: string }).command).toBe('npm run start -- -p 4555');
    vi.stubEnv('SWK_PORT', '');
    vi.stubEnv('CI', 'true');
    config = await loadConfig();
    expect(config.use?.baseURL).toBe('http://127.0.0.1:4173');
    expect((config.webServer as { command: string }).command).toBe('npm run start -- -p 4173');
  });

  test('PW_REUSE=1 opts in to reusing a server you started', async () => {
    vi.stubEnv('PW_REUSE', '1');
    vi.stubEnv('SWK_PORT', '4555');
    const config = await loadConfig();
    expect((config.webServer as { reuseExistingServer: boolean }).reuseExistingServer).toBe(true);
  });
});
