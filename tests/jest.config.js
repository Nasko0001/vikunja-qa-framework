const path = require('path');
const swc = require.resolve('@swc/jest');

// Shared by every project: Allure environment, SWC TypeScript transform, generous timeout for the real API.
const common = {
  testEnvironment: 'allure-jest/node',
  // One results folder for every level (API suites and the Playwright suite write to the repository root).
  testEnvironmentOptions: { resultsDir: path.resolve(__dirname, '..', 'allure-results') },
  transform: {
    '^.+\\.ts$': [swc, { jsc: { parser: { syntax: 'typescript' }, target: 'es2022' }, module: { type: 'commonjs' } }],
  },
  clearMocks: true,
};

/** @type {import('jest').Config} */
module.exports = {
  // Generous timeout for the real API (a global option, not valid inside a project).
  testTimeout: 60000,
  // Signs in each permanent user once and shares the tokens (authentication is limited to 10 calls per minute per IP).
  globalSetup: '<rootDir>/globalSetup.js',
  testSequencer: '<rootDir>/testSequencer.js',
  projects: [
    { displayName: 'smoke', ...common, rootDir: __dirname, testMatch: ['<rootDir>/smoke/**/*.test.ts'] },
    { displayName: 'contract', ...common, rootDir: __dirname, testMatch: ['<rootDir>/contract/**/*.test.ts'] },
    { displayName: 'integration', ...common, rootDir: __dirname, testMatch: ['<rootDir>/integration/**/*.test.ts'] },
    // Serial stage (README 1.6): account lock first, then the per-IP rate limit, which blocks sign-ins for about a minute.
    { displayName: 'serial', ...common, rootDir: __dirname, testMatch: ['<rootDir>/serial/**/*.test.ts'] },
  ],
};
