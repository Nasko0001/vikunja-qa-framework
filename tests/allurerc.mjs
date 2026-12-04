import { defineConfig } from 'allure';

/**
 * Allure 3 report of the whole framework (API suites, browser suite, performance runs): results are read from
 * ../allure-results, the report is written to ../allure-report. The history file keeps the trend between runs.
 * Quality gate (QAP section 6): no failed test; a known issue is reported as passed (it.failing), so it never fails it.
 */
export default defineConfig({
  name: 'Vikunja QA framework (Vikunja v2.8.0)',
  output: '../reports/allure',
  historyPath: '../allure-history.jsonl',
  appendHistory: true,
  plugins: {
    awesome: {
      options: {
        reportName: 'Vikunja QA framework',
        reportLanguage: 'en',
        singleFile: false,
      },
    },
  },
  qualityGate: {
    rules: [{ maxFailures: 0, fastFail: false }],
  },
});
