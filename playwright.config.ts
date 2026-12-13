import { defineConfig, devices } from '@playwright/test';

const baseURL = process.env.E2E_BASE_URL || 'http://127.0.0.1:3000';
const skipWebServer = process.env.E2E_SKIP_WEBSERVER === '1';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 45_000,
  expect: {
    timeout: 12_000,
  },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
  },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        ...(process.env.PLAYWRIGHT_CHANNEL ? { channel: process.env.PLAYWRIGHT_CHANNEL } : {}),
      },
    },
  ],
  ...(skipWebServer
    ? {}
    : {
        webServer: [
          {
            command: 'npm run start:server',
            url: 'http://127.0.0.1:5000/api/health',
            reuseExistingServer: !process.env.CI,
            timeout: 60_000,
          },
          {
            command: 'npm run start -- -p 3000',
            url: 'http://127.0.0.1:3000/admin',
            reuseExistingServer: !process.env.CI,
            timeout: 90_000,
          },
        ],
      }),
});
