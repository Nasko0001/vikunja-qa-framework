# Test design: Level 3 end-to-end suite (TC-E2E-*)

Version 1.0, draft for review. Three browser cases with Playwright and the Page Object Model. Shared conventions are in [README.md](README.md).

## 1. Scope and principle
End-to-end tests check what only a browser can show: the web application, its controls and its feedback to the user. Business rules are already proven at the API level, so each case **sets up and verifies through the API** and uses the browser only for the user actions under test. This keeps the cases short, fast and diagnosable: when a case fails, the API read-back tells whether the rule or the interface is at fault.

## 2. Design of the suite
| Topic | Decision |
|---|---|
| Tool | Playwright (TypeScript) on Chromium, Firefox and WebKit, the same cases on each; a case is passed only when it passes on all three, and the browser is a parameter of the result; one worker; retries 1 in CI, reported as flaky when a retry was needed (QAP exit criterion: pass rate at least 90 percent with retried tests reported). |
| Authentication | **Pre-authenticated storage state** per user (A and B), created once per run by `globalSetup`: the already recorded API session token is written to the web application's local storage before the first page load. This costs **no extra sign-in** (authentication budget). The browser sign-in form itself is not under test here. Where the application stores its token (local storage key) is confirmed during implementation with `playwright codegen`. |
| Page Objects | `ProjectPage` (list and Kanban views, view switcher), `TaskDetailPanel` (title, done toggle, due date), `KanbanBoard` (columns, cards, bucket limit control, drag), `ShareDialog` (user search, level selector, share list), `Toast` (feedback messages). Selectors live only in Page Objects. |
| Locator strategy | Role and accessible-name locators first, `data-*` attributes if the application has them, visible text last. No CSS chains or XPath. Because the interface has not been explored with a browser yet, **the locators are discovered in the first implementation step** and recorded in the Page Objects; the cases below describe user actions, not selectors. |
| Data | Created by the test through the API service objects (`[TEST] e2e ...`), removed in teardown. The user interface is never used to create fixtures. |
| Waiting | Playwright auto-waiting and web-first assertions (`expect(locator).toBeVisible()`); no fixed sleeps. |
| Evidence | Trace on first retry, screenshot and video on failure, attached to the Allure result. |
| Drag and drop | The Kanban board uses a drag library: a drag is performed with explicit mouse steps (`mouse.move`, `down`, intermediate `move` calls, `up`) because a single `dragTo` may not trigger it. The helper is part of `KanbanBoard` and is verified by its own check (a drag between two empty-limit columns) before TC-E2E-KAN-01 runs. |
| Environment | Local compose stack or the nightly host; base URL from configuration; version check as in `globalSetup`. |

## 3. Cases

### TC-E2E-TSK-01 Create and complete a task in the web application
Priority P2. Level L3. Requirements: SRS-F-010.2, SRS-F-009.2. Business rules: BR-12, BR-11.
Preconditions: API setup creates project `P` for user A (Kanban default structure); storage state of A.
| # | User action | Expected result | Kind |
|---|---|---|---|
| 1 | Open the project `P` in the list view | the project title is shown; no task | specified |
| 2 | Type a task title in the "add task" field and confirm | the task appears in the list with that title | specified |
| 3 | API check: `GET /projects/{P}/tasks` | one task with that title, not done, in the default bucket (To-Do) | specified (SRS-F-009.2) |
| 4 | Open the task and mark it as done | the task is shown as done (done indicator) and the interface confirms the change | specified |
| 5 | API check: `GET /tasks/{id}` and the Kanban view listing | `done = true` and the task is in the **Done** bucket | specified (SRS-F-010.2) |
| 6 | Switch to the Kanban view | the task card is in the Done column | specified |
Teardown: delete `P` by API.

### TC-E2E-KAN-01 Drag and drop between buckets, done state, work-in-progress limit
Priority P2. Level L3. Requirements: SRS-F-010.1, SRS-F-010.4, SRS-F-011.1. Business rules: BR-12, BR-13.
Preconditions: API setup: project `P` with tasks `T1`, `T2`, `T3` in To-Do; the Doing bucket gets a limit of 1 by API; storage state of A.
| # | User action | Expected result | Kind |
|---|---|---|---|
| 1 | Open the Kanban view of `P` | three columns To-Do, Doing, Done; the three cards in To-Do | specified |
| 2 | Drag `T1` to the Done column | the card is in Done | specified |
| 3 | API check | `T1.done = true` and bucket Done (SRS-F-010.1) | specified |
| 4 | Drag `T1` from Done to Doing | the card is in Doing | specified |
| 5 | API check | `T1.done = false` (SRS-F-010.4) | specified |
| 6 | Drag `T2` to Doing (the limit of 1 is reached) | the column already shows "1/1 Limit reached"; the card **does not stay** in Doing and remains in To-Do; **no error message** is shown | recorded (observed in a browser at implementation; the API refusal is 412 code 10004) |
| 7 | API check | `T2` is still in To-Do; Doing holds only `T1`; the API answer to the same move is 412 code 10004 (SRS-F-011.1) | specified |
| 8 | Reload the page | the board matches the API state (no card lost or duplicated) | specified |
Teardown: delete `P` by API.
Risk: drag flakiness (see section 2). Implementation notes: the fixture sets the limit with `kanban.setLimit`, which keeps the bucket position (a v1 bucket update replaces the bucket and a body without `position` reorders the board, which broke the drag in the first attempt).

### TC-E2E-SHR-01 Share a project, the second user sees the right rights
Priority P2. Level L3. Requirements: SRS-F-001.1, SRS-F-002.2, SRS-F-002.3, SRS-F-002.7. Business rules: BR-01, BR-02, BR-03.
Preconditions: API setup: project `P` with task `T` owned by A; two browser contexts, one with the storage state of A and one with B (no share yet).
| # | User action | Expected result | Kind |
|---|---|---|---|
| 1 | Context B opens `P` by its address | access refused: the interface shows that the user may not see the project | specified (SRS-F-001.1 at interface level); message to observe |
| 2 | Context A opens the sharing dialog of `P`, searches B, selects level "Read only", confirms | B is listed with the read level | specified |
| 3 | Context B reloads `P` | the project and task `T` are visible; the controls to add or edit a task are absent or disabled | specified (SRS-F-002.2); control state to observe |
| 4 | API check as B: `PUT /projects/{P}/tasks` | 403 | specified |
| 5 | Context A changes B's level to "Read and write" in the dialog | the list shows the new level | specified (SRS-F-002.7) |
| 6 | Context B reloads and adds a task `T2` through the interface | the task appears for B and for A (after A reloads) | specified (SRS-F-002.3) |
| 7 | Context B looks for the control to delete the project | not available (or refused with a message) | specified (SRS-F-002.3); control state to observe |
| 8 | API check as B: `DELETE /projects/{P}` | 403 | specified |
Teardown: delete shares and `P` by API; close both contexts.

## 4. Traceability
| Case | Clauses | Business rules | Priority |
|---|---|---|---|
| TC-E2E-TSK-01 | SRS-F-010.2, SRS-F-009.2 | BR-12, BR-11 | P2 |
| TC-E2E-KAN-01 | SRS-F-010.1, SRS-F-010.4, SRS-F-011.1 | BR-12, BR-13 | P2 |
| TC-E2E-SHR-01 | SRS-F-001.1, SRS-F-002.2, SRS-F-002.3, SRS-F-002.7 | BR-01, BR-02, BR-03 | P2 |

## 5. Entry, exit
Entry: integration suite passed (QAP section 6). Exit: no P1 failure; pass rate at least 90 percent with retried tests reported.

## 6. Decisions to take before coding
1. Chromium only for the baseline, or also Firefox? (Recommendation: Chromium only; a second browser doubles the nightly time for little value on a portfolio project.)
2. Accept that locators and the "to observe" interface messages are discovered in the first implementation step, with this document updated afterwards?
3. Storage state by token injection (no extra sign-in) as designed, or one real sign-in through the form per user (costs 2 sign-ins per run, tests the form)?
