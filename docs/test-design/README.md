# Test design

Version 1.0 (draft for review). Test design for Vikunja v2.8.0, written before the code. One document per level; this page holds what they share.

| Document | Level | Cases |
|---|---|---|
| [contract-suite.md](contract-suite.md) | L1 contract | TC-CTR-01 to 04 |
| [integration-suite.md](integration-suite.md) | L2 integration | TC-INT-* (17 cases) |
| [e2e-suite.md](e2e-suite.md) | L3 end to end | TC-E2E-* (3 cases) |
| [performance-suite.md](performance-suite.md) | L3 performance | TC-PERF-* (2 cases) |
| Smoke (L0) | L0 | TC-SMK-01 to 04, implemented in `tests/smoke/` |
| [coverage-matrix.md](coverage-matrix.md) | all | Generated: clause to cases and case to clauses |

Parents: SRS (requirements), QAP (strategy and baseline test set), `docs/exploratory-testing/` (verified behaviour), `docs/defects/DEFECT-REGISTER.md` (known issues).

## 1. Shared conventions

### 1.1 Anatomy of a test case
Every case states: identifier, title, priority, level, requirements (explicit clause identifiers, so that traceability can be generated), preconditions, data, steps (action, expected result, kind of expectation) and teardown. The same fields become the test case in SquashTM: name, reference (the identifier), importance (P1 very high, P2 high, P3 medium, P4 low), prerequisite, steps and expected results.

### 1.2 Kind of expectation (Allure label `behaviour`)
| Kind | Meaning | A failure is |
|---|---|---|
| **specified** | Stated by an SRS clause or by a published specification, and observed on the instance. | A defect candidate. |
| **recorded** | Observed on the instance, not promised by any document. | A change to review, not an automatic defect. |
| **to observe** | Stated by an SRS clause but never executed so far. The first run decides: the value is confirmed (becomes specified) or the SRS is corrected. | A design review item. |

### 1.3 Identifiers and tags
`TC-<LEVEL>-<SUITE>-<NN>` appears at the start of the test title, then the priority tag `[P1]` to `[P4]`, then the title. Allure labels: `epic` = business rule, `feature` = SRS group, `story` = case, `severity` from the priority, `tag` = `@D-nn` for a known issue, `behaviour` = kind. Requirements are attached as an Allure link per clause.

### 1.4 Users and data
- **A** (owner) and **B** (collaborator) are permanent users, signed in once per run by `globalSetup`. They are never the subject of a destructive test.
- **Disposable users** are registered with `POST /api/v1/register` by the suite that needs one (name `tst<suite><random>`): `C` (CSV import), `T` (trash and Inbox deletion), `L` (account lock). Registered users and sessions cannot be removed through the API (BRD section 8), so the number of disposable users per run is fixed and small (3).
- Resources are named `[TEST] <suite> <purpose> <random>`, created by the test itself, and registered in the teardown registry the moment they are created. A final sweep deletes every project of A, B and the disposable users whose title starts with `[TEST]` or equals "Imported from CSV".
- Service objects wrap every endpoint (`projects`, `tasks`, `shares`, `teams`, `kanban`, `relations`, `migration`, `tokens`, `auth`); tests never build raw requests except where the request itself is the subject.

### 1.5 Authentication budget (BRD section 8, constraint 3)
Sign-in and registration are limited to 10 per minute per IP address. An in-process **authentication gate** lets at most 8 such calls through per sliding minute and waits otherwise. For this to be exact, the integration project runs in **one worker**. Calls per run: `globalSetup` 2 (A, B); `C` 2; `T` 2; account-lock suite about 16 (paced over 90 seconds); rate-limit suite last. Tokens are reused until 60 seconds before expiry (600 seconds lifetime).

### 1.6 Execution order and stages
1. Smoke (4 cases) then contract (4 cases): gate G0.
2. Integration, one worker, files in this order: ISO, SHR, INH, REL, KAN, TRH, CSV, AUT-01 (gate G1 up to here).
3. **Serial stage**: TC-INT-AUT-02 (account lock, long), then TC-INT-AUT-03 (rate limit, last, because it blocks every sign-in from the runner for about a minute).
4. The nightly run takes every level, in this order: smoke, contract, integration, end to end, performance, and the serial stage last.

### 1.7 Waiting
No fixed sleeps. A `waitFor(condition, timeout, interval)` helper polls and fails with the last observed value. Allowed waits: the CSV import status (until a **new** run has finished, timeout 60 s), token expiry (poll until 401, timeout 15 s), the rate-limit window (computed from the gate, not guessed).

### 1.8 Reading data back
After every state-changing call that the case is about, the test **re-reads** the resource (the v1 task update response omits labels, O-04). Bucket contents are read from the view task listing, never from the bucket list (SRS-F-009.6). Updates on v1 send complete bodies, v2 uses PATCH (SRS-F-020.1, F-020.2).

### 1.9 Notation
Paths are relative to `/api/v1` unless prefixed `v2`. `P`, `C`, `G` are project ids (parent, child, grandchild), `T` a task id, `V` a view id, `Bk` a bucket id. "B" and "A" are users. Levels: 0 read, 1 read and write, 2 admin.

## 2. Coverage
The coverage matrix (requirement clause to cases) is generated from the `Requirements:` lines of these documents by `tools/squash/build_trace.py` (see section 3). The release rule of the QAP (section 6) is checked by the same script: every clause of the high-priority groups traced to at least one case, except clauses verified by source reading only.

## 3. Open design decisions
Collected in each document under "Decisions to take before coding" and summarised when the design is reviewed.
