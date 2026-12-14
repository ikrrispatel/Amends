import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  expect: { timeout: 5_000 },
  fullyParallel: false,
  reporter: [['line'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:3000',
    ...devices['Desktop Chrome'],
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'npm run dev -- --hostname 127.0.0.1',
    url: 'http://127.0.0.1:3000',
    reuseExistingServer: false,
    env: {
      ...process.env,
      AMENDS_REVIEWER_TOKEN: 'local-test-reviewer',
      AMENDS_DATABASE_PATH: '/tmp/amends-playwright.sqlite',
      AMENDS_SAGA_DATABASE_PATH: '/tmp/amends-playwright-sagas.sqlite',
    },
  },
});
