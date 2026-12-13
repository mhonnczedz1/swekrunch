import { defineConfig, devices } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4173';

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
  // The build comes from `npm run verify` (or `npm run build`).
  webServer: {
    command: 'npm run start -- -p 4173',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
  },
  projects,
});
