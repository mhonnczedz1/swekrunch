// @vitest-environment node
import { afterEach, describe, expect, test, vi } from 'vitest';

async function loadConfig() {
  vi.resetModules();
  return (await import('../playwright.config')).default;
}

describe('playwright webServer', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  test('never reuses a running server unless PW_REUSE=1', async () => {
    vi.stubEnv('PW_REUSE', '');
    vi.stubEnv('CI', '');
    const config = await loadConfig();
    expect((config.webServer as { reuseExistingServer: boolean }).reuseExistingServer).toBe(false);
  });

  test('PW_REUSE=1 opts in to reusing a server you started', async () => {
    vi.stubEnv('PW_REUSE', '1');
    const config = await loadConfig();
    expect((config.webServer as { reuseExistingServer: boolean }).reuseExistingServer).toBe(true);
  });
});
