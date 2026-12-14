import { defineConfig, devices } from '@playwright/test';

// End-to-end tests run against the real Supabase project with the demo shop,
// one at a time (they share the demo data), in the Chrome already installed.
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'setup', use: { channel: 'chrome' }, testMatch: /reset-demo\.setup\.ts/ },
    { name: 'desktop', use: { viewport: { width: 1280, height: 900 }, channel: 'chrome' }, dependencies: ['setup'] },
    { name: 'phone', use: { ...devices['Pixel 7'], channel: 'chrome' }, testMatch: /public\.spec/, dependencies: ['setup'] },
    // Safari's engine, on demand: WEBKIT=1 npx playwright test --project=iphone
    // (needs `npx playwright install webkit`; CI does not run it).
    ...(process.env.WEBKIT
      ? [{ name: 'iphone', use: { ...devices['iPhone 14'] }, testMatch: /public\.spec/, dependencies: ['setup'] }]
      : []),
  ],
  webServer: {
    command: `npm run dev -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
