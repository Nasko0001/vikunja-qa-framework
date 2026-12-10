import { defineConfig } from '@playwright/test';

/**
 * Level 3 end-to-end suite (docs/test-design/e2e-suite.md): Chromium, Firefox and WebKit, one worker, pre-authenticated storage state
 * per user (token injection, no extra sign-in), trace, screenshot and video kept for every failed attempt.
 */
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  globalSetup: './global-setup.ts',
  reporter: [['list'], ['allure-playwright', { resultsDir: '../allure-results' }]],
  use: {
    baseURL: process.env.VIKUNJA_BASE_URL || 'http://localhost:3456',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    viewport: { width: 1400, height: 900 },
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
});
