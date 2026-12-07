# Test design: Level 3 performance suite (TC-PERF-*)

Version 1.0, draft for review. Two load cases with k6 (installed locally, version 2.0.0). Shared conventions are in [README.md](README.md). Requirement: SRS-NF-008 (baselines are measured and tracked as regressions, not promised as service levels).

## 1. Principle: baseline, then regression
SRS-NF-008 does not fix any threshold, because the environment (a developer PC, a shared CI runner, a 2-core ARM host) changes the numbers. The design therefore has three parts:
1. **Baseline run**: the profile is run on the target environment, and its measurements (median, 95th and 99th percentile of the request duration, requests per second, error rate) are stored in `perf/baselines/<case>-<environment>-<profile>.json` (one baseline per environment **and load profile**) together with an environment fingerprint (CPU count, memory, Vikunja version, database version, dataset size).
2. **Regression run**: the same profile is run again (the integrity profile of TC-PERF-02 judges correctness only and has no latency threshold); the thresholds are computed **from the stored baseline of the same environment**: 95th percentile at most 1.5 times the baseline, error rate below 1 percent (QAP section 6). No baseline for an environment means the run records one and passes with a note.
3. **Review**: a threshold failure is reported as a regression to analyse (a change of environment, or of the product), not as a defect.

## 2. Shared design
| Topic | Decision |
|---|---|
| Tool | k6 scripts in TypeScript-compatible JavaScript under `perf/`; run locally or by `docker run grafana/k6` in CI; summary exported as JSON (`--summary-export`) and converted to an Allure attachment and a SquashTM execution comment by the reporter. |
| Authentication | **One sign-in** in `setup()` and the token shared with all virtual users through the setup data (1 authentication call; the token lives 600 seconds, so a profile lasts at most 8 minutes). |
| Data | Created in `setup()` through the API (`[TEST] perf ...`), removed in `teardown()`. Only user A, in dedicated projects. |
| Profiles | **sanity** (1 virtual user, 20 seconds, run on every merge to check the script), **load** (the baseline profile: ramp 0 to 10 virtual users in 30 seconds, hold 2 minutes, ramp down 20 seconds), **spike** (0 to 30 in 10 seconds, hold 30 seconds; nightly), **soak** (10 virtual users for 15 minutes; weekly, optional). CI uses sanity and a reduced load (5 virtual users, 1 minute). |
| Checks | Each response is checked for the status and the shape (the same Zod schema constants as the contract suite are not available in k6, so the check is a minimal shape test). A failed check counts as an error. |
| Think time | `sleep(0.1)` to 0.5 seconds with jitter, to resemble users and avoid an unrealistic closed loop. |
| Reading | Counters and trends named `list_duration`, `create_duration`; thresholds declared in the script from the baseline file. |

## 3. Document correction proposed
SRS-NF-008 and the QAP row of TC-PERF-01 speak of "task listing (100 items per request)". The server caps a page at **50** items whatever is requested (SRS-F-020.3, finding F-27), so a request of 100 items is impossible. The design measures the listing of **pages of 50 items** over a project of 120 tasks (three pages). Corrections applied: SRS-NF-008 "listing tasks (pages of 50, the maximum the server returns)" and the QAP row "Task listing under load (pages of 50 items)".

## 4. Cases

### TC-PERF-01 Task listing under load
Priority P3. Level L3. Requirements: SRS-NF-008 (and SRS-F-020.3 for the page size).
Data (setup): project `P` of A with **120 tasks** created with three v2 bulk calls (`POST v2 /projects/{P}/tasks/bulk`, up to 100 tasks per call).
Scenario (each iteration of a virtual user):
| # | Request | Check |
|---|---|---|
| 1 | `GET v2 /projects/{P}/tasks?per_page=50&page=1` | 200; `items.length` 50; `total` 120; `total_pages` 3 |
| 2 | `GET v2 /projects/{P}/tasks?per_page=50&page=3` | 200; 20 items |
| 3 | `GET /projects/{P}/tasks?per_page=50` (v1) | 200; array of 50; header `x-pagination-total-pages` 3 |
| 4 | `GET /projects` (list of projects) | 200 |
Measures: `http_req_duration` per request name (tags `list_v2`, `list_v1`, `projects`), throughput, error rate. Thresholds: p95 of each name at most 1.5 times the baseline; `http_req_failed` below 1 percent; `checks` above 99 percent.
Teardown: delete `P`.

### TC-PERF-02 Concurrent task creation
Priority P3. Level L3. Requirements: SRS-NF-008. Risk R-06 (concurrent creation produces errors or inconsistent state).
Data (setup): one empty project `P` of A (all virtual users write in the **same project**, to put pressure on the per-project task counter).
Scenario: each virtual user creates tasks (`PUT /projects/{P}/tasks {title: "[TEST] perf <vu>-<iter>"}`) for the whole profile; the `shared-iterations` variant (20 virtual users, 10 tasks each = 200 tasks) is used for the integrity check below.
| # | Request or check | Expected | Kind |
|---|---|---|---|
| 1 | `PUT /projects/{P}/tasks` | 201 with an `id`; the answer carries the task `index` | specified |
| 2 | After the run (`teardown` before deletion), read all tasks of `P` page by page (pages of 50) | the number of tasks equals the number of 201 answers; **all task ids are unique** | specified |
| 3 | Check the `index` (the per-project task number) of all tasks | every index is unique | **to observe** (a duplicate index would reveal a race in the project counter; the first baseline run records the outcome) |
Thresholds: as TC-PERF-01 for `create_duration`; the integrity checks (2, 3) are exact.
Teardown: delete `P`.

### Backlog (not in the baseline)
TC-PERF-03 Kanban bucket moves under load (SRS-NF-008 names bucket moves); to be added after the baseline of the two cases above.

## 5. Traceability
| Case | Clause | Business rule | Risk | Priority |
|---|---|---|---|---|
| TC-PERF-01 | SRS-NF-008 | (non-functional) | R-06 | P3 |
| TC-PERF-02 | SRS-NF-008 | (non-functional) | R-06 | P3 |

## 6. Decisions to take before coding
1. Apply the document correction of section 3 (50 items per page) to the SRS, the QAP and SquashTM?
2. Baselines are stored per environment and profile in the repository (`perf/baselines/`): accepted? (They are small JSON files and make the regression check meaningful in CI.)
3. Local baseline first, then a nightly baseline on a hosted environment when one exists.
