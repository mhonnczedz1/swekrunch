import { defineConfig, devices } from '@playwright/test';

import { portsFor } from './scripts/ports.mjs';

const { app: port } = portsFor(import.meta.dirname);
const baseURL = `http://127.0.0.1:${port}`;

const devicesByName = {
  desktop: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
  phone: devices['Pixel 7'],
  'phone-webkit': devices['iPhone 15'],
};

const projects = (['light', 'dark'] as const).flatMap((colorScheme) =>
  Object.entries(devicesByName).map(([name, device]) => ({
    name: colorScheme === 'light' ? name : `${name}-dark`,
    use: { ...device, colorScheme },
  })),
);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL },
  // The build comes from `npm run verify` (or `npm run build`). A server already on the port is never
  // reused, so a stale or unrelated process can't make the suite pass. Set PW_REUSE=1 to opt in.
  webServer: {
    command: `npm run start -- -p ${port}`,
    url: baseURL,
    reuseExistingServer: process.env.PW_REUSE === '1',
  },
  projects,
});
