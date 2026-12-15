import { defineConfig } from '@playwright/test';

import base from './playwright.config';
import { portsFor } from './scripts/ports.mjs';

const { gallery: port } = portsFor(import.meta.dirname);
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: './tests/gallery',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { ...base.use, baseURL },
  // Built by scripts/gallery-tests.mjs (npm run build:gallery). Never reuses a running server unless PW_REUSE=1.
  webServer: {
    command: 'npm run start:gallery',
    env: { SWK_GALLERY_PORT: String(port) },
    url: baseURL,
    reuseExistingServer: process.env.PW_REUSE === '1',
  },
  snapshotPathTemplate: 'tests/gallery/__screenshots__/{projectName}/{arg}{ext}',
  expect: { toHaveScreenshot: { maxDiffPixelRatio: 0.002, scale: 'css' } },
  projects: base.projects,
});
