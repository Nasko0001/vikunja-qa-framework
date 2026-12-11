# Pipeline design: continuous integration

Version 1.0, draft for review. How the test levels of the QAP run automatically in GitHub Actions, and what Firefox and WebKit add to the end-to-end suite.

## 1. Goals
- Every change is checked without a person starting anything.
- A run is reproducible from the repository alone: no stored secret, no server to maintain.
- A red run means something to look at; it is never ignored as "the pipeline is often red".
- The whole fits in the free allowance of a private repository.

## 2. Workflows
| Workflow | Starts on | Content | Gate (QAP section 6) | Time limit |
|---|---|---|---|---|
| `pull-request` | pull request to `main` | type check, smoke, contract | G0 | 10 min |
| `main` | push to `main` | type check, smoke, contract, integration | G1 | 15 min |
| `nightly` | every night, and on demand | smoke, contract, integration, end to end on three browsers, performance (`ci` profile), serial stage last | nightly | 40 min |

A push that changes only documents (`docs/**`, `*.md`) starts no test run. A new push cancels the run still in progress for the same branch. The soak profile stays manual.

The nightly runs every level against one instance, so that its report and traceability matrix are complete.

## 3. Steps of one run
Each workflow runs a single job on `ubuntu-latest`: one instance, one IP address, so the sign-in budget of the framework applies unchanged.

1. Check out the repository.
2. Copy `infra/.env.example` to `infra/.env`; set `COMPOSE_PROFILES=sut`; replace every `change-me` with a random value generated in the run.
3. Start Vikunja and PostgreSQL; wait until `/api/v1/info` answers.
4. Install Node 26 and the packages (`npm ci`), with the package cache.
5. Create the two users (`tools/bootstrap/create-test-users.mjs --env-file infra/.env`).
6. Run the levels of the workflow, in the order of the test design (README 1.6).
7. Build the Allure report and the traceability matrix, even when a test failed.
8. Upload the report, and on failure the Vikunja logs and the browser traces.

## 4. What blocks, and what only warns
| Result | Effect |
|---|---|
| Smoke failure | The run stops at once |
| Contract or integration failure | The run fails |
| Known issue (`it.failing`, tagged `D-nn`) | Passes; listed separately in the report |
| Browser test that passes only on retry | Run passes; reported as flaky |
| Performance: error rate or integrity check | The run fails |
| Performance: latency above 1.5 times the baseline | Warning only (shared runners are noisy) |

A private repository on the free plan cannot enforce a required check, so nothing technically prevents a merge on a red run. The rule is applied by hand: no merge while the pull request check is red. Enforcement is switched on when the repository becomes public.

## 5. Flaky tests
- API tests are never retried: a failure is a failure.
- Browser tests are retried once; a retry that passes is counted as flaky.
- A test that is flaky or fails without a product cause twice within 14 days is investigated before any new test is written.
- A P1 test is never skipped. A P2 or lower test may be skipped only with a ticket number in its title, for at most 14 days.

## 6. Browsers
| Browser | Playwright project | Runs |
|---|---|---|
| Chromium | `chromium` | nightly and local |
| Firefox | `firefox` | nightly and local |
| WebKit | `webkit` | nightly and local |

- The same three cases run on each project, one worker, one after the other: 9 executions, one set of sessions.
- Results keep one test case identifier; the browser is a parameter of the Allure result. A case is passed only if it passes on all three.
- Known risk: drag and drop (TC-E2E-KAN-01) uses mouse steps verified on Chromium only. A browser difference is first reproduced by hand, then either the helper is corrected or a defect is recorded. A browser is not excluded to make a run green.
- Before the pipeline relies on them, the three projects must pass locally.

## 7. Reports
- Artifact per run: Allure report and traceability matrix, kept 7 days (the free storage is 500 MB; one report is about 18 MB before compression).
- The Allure history file is carried between nightly runs through the cache, so trends are visible.
- The nightly publishes the report to GitHub Pages, also when a test failed, and the README links to it and shows the status badges.
- A change to the code of the report pages republishes them from the results of the last nightly, without running tests (`republish.yml`, also startable by hand).
- SquashTM and MantisBT are not reachable from the runner: results are pushed to them from the local stack, from a downloaded run.

## 8. Performance baseline for the runner
The local baselines do not apply to a runner. The first 7 nightly runs apply only the error rate and integrity checks; the median run is then recorded as `perf/baselines/<case>-ci-ci.json` through a reviewed commit.

## 9. Security
- No repository secret is needed. All passwords are generated in the run and die with it.
- Workflow token limited to read access; only the job that publishes the report may write to GitHub Pages.
- Third-party actions pinned to a commit.

## 10. Cost estimate
Estimates, to be replaced by measured values after the first week. A private repository on the free plan includes 2,000 minutes per month.

| Workflow | Minutes per run | Runs per month | Minutes per month |
|---|---|---|---|
| pull-request | 4 | 30 | 120 |
| main | 6 | 60 | 360 |
| nightly | 22 | 30 | 660 |
| **Total** | | | **about 1,140** |

If the usage passes 1,500 minutes, the nightly drops to three runs a week.

## 11. Order of work
| Step | Content | Done when |
|---|---|---|
| 1 | `pull-request` and `main` workflows | A pull request shows a green G0 run, a push a green G1 run |
| 2 | Firefox and WebKit, locally | 9 of 9 pass on this machine |
| 3 | `nightly` workflow | Three green nights in a row |
| 4 | Runner performance baseline | Baseline committed |

## 12. Changes to other documents once approved
- QAP section 5: the nightly uses an instance created in the run, not a persistent host.
- QAP section 6: latency regression on a runner warns and does not fail.
- QAP section 9 and 11: publication to GitHub Pages happens when the repository is public.
- End-to-end test design section 2: three browsers instead of Chromium only.
