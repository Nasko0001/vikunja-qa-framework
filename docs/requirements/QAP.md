# Quality Assurance Plan (QAP)

## Vikunja task management platform: test strategy and quality governance

| Field | Value |
|---|---|
| Document | QAP |
| Version | 1.1 (draft for review) |
| Date | 2026-12-08 |
| System under test | Vikunja **v2.8.0** (source commit `6e788bf87cebe50e2b8d034b213fcf94ae5449ee`) |
| Parent documents | BRD v1.0 (business rules, risks), SRS v1.0 (requirements) |
| Standards followed | ISTQB CTFL v4.0 (test levels, techniques, terminology), ISO/IEC 25010 (quality characteristics) |

## 1. Purpose and scope
This plan defines how the quality of Vikunja v2.8.0 is verified: objectives, test levels, techniques, environments, entry and exit criteria, defect management, reporting and traceability. Scope follows BRD section 3: projects and sub-projects, tasks, Kanban, sharing and permissions, trash, CSV import and export, authentication and rate limiting, and the differences between API v1 and v2. Out-of-scope features (webhooks, CalDAV, TOTP, OIDC, LDAP and others) are not tested.

## 2. Quality objectives
Priorities derive from the risk register (BRD section 7) and ISO/IEC 25010.

| Characteristic | Objective | Risks | Main requirements |
|---|---|---|---|
| Security (confidentiality, access control) | No user can read or change another user's data; shares behave exactly as specified; guessing is limited | R-01, R-02, R-05 | SRS-F-001 to F-004, F-018, F-019 |
| Functional correctness | Every confirmed rule holds on both API versions | R-03, R-04 | SRS-F-006 to F-017 |
| Reliability (data integrity) | Updates, deletions, imports and access loss never lose or misplace data silently | R-03, R-04 | SRS-F-005, F-013 to F-017, F-020 |
| Compatibility | v1 and v2 differences are known and asserted | R-07 | SRS-F-020 |
| Performance efficiency | Baselines recorded and watched for regression | R-06 | SRS-NF-008 |

## 3. Test levels and strategy
Vikunja's source is not ours, so there are **no white-box unit tests**; the equivalent knowledge is captured in the source-verified clauses (verification code S in the SRS).

| Level | Tool | Target | Technique | Isolation |
|---|---|---|---|---|
| L0 Smoke | Jest + axios | Four core flows; one failure stops the pipeline | State transition | Fresh instance |
| L1 Contract | Jest + Zod (TypeScript) | API responses and error shapes against the OpenAPI specifications of v1 and v2 | Equivalence partitioning, boundary values | Real Vikunja container, no mocks |
| L2 Integration | Jest + axios | Business rules over several calls: permissions, inheritance, relations, Kanban, trash, import, authentication | Decision tables, state transition, equivalence partitioning, boundary values, pairwise on kind and level | Dedicated users per suite, data created and removed per test |
| L3 System (functional) | Playwright with Page Object Model, on Chromium, Firefox and WebKit | Web flows: task lifecycle, Drag & Drop, sharing | Scenario-based | Pre-authenticated storage state per user |
| L3 System (non-functional) | k6 | Listing and creation under load, concurrency | Load, spike, soak (profiles) | Dedicated instance data; reduced profiles on CI |

Language: TypeScript for all suites. Black-box tests assert the HTTP status together with the Vikunja error code. Tests for clauses marked "should" in the SRS (SRS-F-012.5, SRS-F-017.5, SRS-F-018.7) assert the expected behaviour and are tagged with their defect identifier (see section 8).

## 4. Test design conventions
- **Identifiers:** `TC-<LEVEL>-<SUITE>-<NN>`, for example `TC-INT-SHR-02`. The identifier appears in the test title; reporters match on it.
- **Tags in the title:** priority `[P1]` to `[P4]`; requirement clauses in the test metadata (`SRS-F-nnn.m`); known-issue tag `@D-nn` where applicable.
- **Structure:** service objects per resource (projects, tasks, buckets, shares, teams, migration, auth), data factories, a teardown registry executed with `Promise.allSettled`, Page Objects and components for the UI.
- **Test data:** names prefixed `[TEST]` plus a unique suffix; every test creates its own data; shared accounts are never the subject of destructive tests.
- **Authentication budget:** one sign-in per user and suite, tokens reused and refreshed before the 600-second expiry; at most 8 authentication calls per minute from the framework.
- **Waiting:** imports are awaited by polling the migration status until a **new** run has finished; no fixed sleeps.
- **Reading buckets:** contents come from the view task listing, never from the bucket list.
- **Updates:** v1 task updates send complete bodies; v2 uses PATCH.

## 5. Test environment
| Environment | Content | Used by |
|---|---|---|
| Local | Docker Compose stack: Vikunja v2.8.0 + PostgreSQL 18, SquashTM 16.0.0, MantisBT 2.28.4, report server | Development of the framework, exploration |
| CI (per run) | Ephemeral Vikunja started in the GitHub Actions runner from the same compose file, with secrets generated for the run | Pull request, push and nightly runs |
| QA host (deferred) | Persistent Vikunja instance and the management tools (SquashTM, MantisBT, Allure) | Live dashboards, when a server is available |

Pinned versions: Vikunja 2.8.0, PostgreSQL 18, Node 26, Playwright, k6. SquashTM 16.0.0 is published for linux/amd64 only; hosting on ARM requires emulation or an alternative (decision in the deployment phase). Environment constraints (BRD section 8) apply to every environment.

Accounts: two permanent users (A, B) for shared scenarios, disposable users created per suite for registration, lock and rate-limit scenarios. A lock test never targets A or B.

## 6. Entry and exit criteria
| Level | Entry | Exit |
|---|---|---|
| L0 Smoke | Instance healthy (`/api/v1/info`) | 4 of 4 pass, otherwise **no-go** |
| L1 Contract | Smoke passed | 0 failures on contract and error-shape cases |
| L2 Integration | Smoke and contract passed | 0 failures on P1 cases (isolation, permissions, inheritance, trash, lock); P2 failures triaged and ticketed |
| L3 Functional | Integration passed | No P1 failure; pass rate at least 90 percent with retried tests reported |
| L3 Performance | Baselines recorded per environment | Error rate below 1 percent and integrity checks exact. Latency against the baseline fails a local run and only warns on a shared CI runner |

**Quality gates (continuous integration):** G0 on pull request: smoke and contract; G1 on push to the main branch: smoke, contract and integration; nightly: every level, ending with the serial stage; soak: on demand. A smoke failure stops the run; any other failure marks it failed. The quality-gate widget in the Allure report shows whether a run had a failed test. The pipeline is described in `docs/pipeline/pipeline-design.md`, including the flaky test policy. While the repository is private, the rule "no merge on a failed check" is applied by hand.

**Release of the framework baseline** requires every clause of the high-priority SRS groups (F-001 to F-004, F-014, F-018, F-019, F-020) to be traced to at least one passing test case, except clauses verified by source reading only (verification code S, for example SRS-F-014.6 and SRS-F-005.2).

## 7. Baseline test set
30 test cases cover every high-priority group; the remaining SRS clauses form the backlog, extended in reviewed increments. TC-INT-AUT-03 runs alone in a final serial stage: tripping the per-IP limit blocks every sign-in from the runner for about a minute.

| Id | Level | Title | SRS clauses | Prio |
|---|---|---|---|---|
| TC-SMK-01 | L0 | Instance reachable, version v2.8.0, sign-in | F-018.1, NF-009 | P1 |
| TC-SMK-02 | L0 | Project create, read, update, delete | F-014.1, F-020.4 | P1 |
| TC-SMK-03 | L0 | Task lifecycle: create, update, done, delete | F-010.2, F-014.1 | P1 |
| TC-SMK-04 | L0 | Share a project and read it as another user | F-002.1, F-002.2 | P1 |
| TC-CTR-01 | L1 | v1 projects and tasks conform to the OpenAPI schema | F-020.6, NF-007 | P2 |
| TC-CTR-02 | L1 | v2 responses conform; list envelope and page cap | F-020.3, F-020.6, NF-007 | P2 |
| TC-CTR-03 | L1 | Error shapes and codes, v1 versus v2 | F-001.5, F-014.2, F-020.4, F-020.5 | P2 |
| TC-CTR-04 | L1 | v1 update replaces, v2 PATCH is partial | F-020.1, F-020.2 | P1 |
| TC-INT-ISO-01 | L2 | Isolation matrix: read, list, search, update, delete, no token | F-001.1 to F-001.5, NF-001, NF-005 | P1 |
| TC-INT-SHR-01 | L2 | Permission matrix, level by operation, owner rights, immediate level change | F-002.1 to F-002.5, F-002.7 | P1 |
| TC-INT-SHR-02 | L2 | Team share and team administrator flag | F-002.1, F-002.6, F-003.6 | P2 |
| TC-INT-SHR-03 | L2 | Link share: listing rights, password, no edit, revocation | F-002.1, F-003.1 to F-003.3, F-003.5 | P2 |
| TC-INT-SHR-04 | L2 | Immediate revocation and assignment cleanup | F-003.4, F-005.1, F-006.1 to F-006.3 | P1 |
| TC-INT-INH-01 | L2 | Inheritance and nearest-grant rule | F-004.1 to F-004.4 | P1 |
| TC-INT-REL-01 | L2 | Opposite relation for the eleven kinds | F-007.1, F-007.2 | P2 |
| TC-INT-REL-02 | L2 | Cycle, self, duplicate and cross-user relations | F-001.6, F-007.3 to F-007.6, F-008.4 | P2 |
| TC-INT-KAN-01 | L2 | Default structure, default bucket, bucket deletion, last bucket | F-009.1 to F-009.6 | P2 |
| TC-INT-KAN-02 | L2 | Done synchronisation in both directions | F-010.1 to F-010.4 | P2 |
| TC-INT-KAN-03 | L2 | WIP limit on move and create | F-011.1 to F-011.3, F-011.5 | P2 |
| TC-INT-TRH-01 | L2 | Delete, trash, restore, permanent delete (task and project tree), deletion of an owner's Inbox (disposable user) | F-014.1 to F-014.5, F-014.7 | P1 |
| TC-INT-CSV-01 | L2 | Asynchronous CSV import with mapping and boundaries | F-016.1 to F-016.10 | P2 |
| TC-INT-AUT-01 | L2 | Session lifetime and refresh cookie; API token scope, revocation, expiry | F-018.2 to F-018.6 | P2 |
| TC-INT-AUT-02 | L2 | Account lock with a disposable user | F-018.1, F-019.2 to F-019.4, NF-002, NF-003 | P1 |
| TC-INT-AUT-03 | L2 | Per-IP rate limit on sign-in (serial stage, runs last) | F-019.1, NF-002 | P1 |
| TC-INT-AUT-04 | L2 | Token with a past expiry date (known issue D-06) | F-018.7 | P2 |
| TC-E2E-TSK-01 | L3 | Create and complete a task in the web application | F-009.2, F-010.2 | P2 |
| TC-E2E-KAN-01 | L3 | Drag & Drop between buckets, done state, WIP limit | F-010.1, F-010.4, F-011.1 | P2 |
| TC-E2E-SHR-01 | L3 | Share a project; the second user sees the right rights | F-001.1, F-002.2, F-002.3, F-002.7 | P2 |
| TC-PERF-01 | L3 | Task listing under load (pages of 50 items) | F-020.3, NF-008 | P3 |
| TC-PERF-02 | L3 | Concurrent task creation | NF-008 | P3 |

Distribution: 4 smoke, 4 contract, 17 integration, 3 end to end, 2 performance (30 test cases). Clauses covered: 81 of 108 functional clauses and 7 of 9 non-functional requirements (generated in `docs/test-design/coverage-matrix.md`); the high-priority groups are covered completely except the clauses verified by source reading only (SRS-F-014.6, SRS-F-005.2).

## 8. Defect management
| Item | Rule |
|---|---|
| Severity | P1 blocking (data exposure, data loss, service unusable); P2 major (main function broken, no workaround); P3 minor (secondary function, workaround exists); P4 cosmetic or documentation |
| Lifecycle | NEW, IN ANALYSIS, IN DEVELOPMENT, RESOLVED, TO RETEST, CLOSED |
| Tracker | MantisBT project "Vikunja QA" (categories Functional, Performance); failures of `[P1]` and `[P2]` tests open a ticket automatically through the reporter; lower severities are logged manually |
| Known discrepancies | Recorded in the defect register (`docs/defects/DEFECT-REGISTER.md`). A test for a "should" clause asserts the expected behaviour, carries its `@D-nn` tag and is **reported separately** so that a known issue does not block a gate; when the defect is fixed the tag is removed |
| Upstream defects | D-06 and D-07 (and D-04, D-05, D-08 once verified) are candidates for upstream reports to the Vikunja project; a report is an optional step linked from the Mantis ticket, which stays the system of record |
| Evidence | Each ticket carries the request, the response, the SRS clause, the finding identifier and the Allure link |

## 9. Reporting and traceability
- **Chain:** business rule (BR) to requirement clause (SRS) to test case (TC) to result to defect (D).
- **Test management:** SquashTM holds the requirements (imported from the SRS), the test cases and a campaign with one iteration per pushed run, named after its gate; a reporter run from the local stack pushes success or failure per test case identifier.
- **Reports:** Allure per run, with severity, feature and story labels, a quality-gate widget and a landing page; history is kept between nightly runs. In CI the report is attached to the run; it is published to GitHub Pages once the repository is public. Locally the report server serves it.
- **Matrix:** a traceability matrix is generated from the test metadata (requirement to test case to latest result to defect) and published with each run.
- **Coverage:** requirement coverage (clauses with at least one passing test) is the primary metric; line coverage is not applicable (black-box target).

## 10. Risks and mitigations (project level)
| Risk | Mitigation |
|---|---|
| Authentication limit of 10 per minute per IP stalls suites | Shared users and tokens per suite, throttled authentication helper |
| Account lock caused by failed-login tests | Disposable users only; recovery through the database in the local environment |
| Asynchronous imports cause flaky assertions | Poll the migration status for a new finished run |
| Wrong update semantics lose data in tests | Complete bodies on v1, PATCH on v2; contract test TC-CTR-04 guards the rule |
| Users and sessions accumulate and cannot be removed | Unique prefixes, environment reset between campaigns |
| SquashTM image is amd64-only | Emulation, native Java archive or hosting on the developer machine, decided at deployment |
| Performance numbers on shared CI runners are noisy | Regression baselines instead of absolute service levels; heavy profiles run locally |
| Behaviour changes with a new Vikunja version | Version pinned; re-run exploration and review the BRD and SRS before upgrading |
| Browser tests are flaky | Auto-wait, one retry in CI, traces and screenshots on failure |

## 11. Roles and phases
Role: one QA engineer owns the framework, the documents and the reports.

| Phase | Content | Result |
|---|---|---|
| 1 Local | Compose stack, first-time tool setup, exploration, requirement documents | Done |
| 2 Framework | Helpers, reporters, baseline test set built level by level | Test suites and Allure reports |
| 3 CI | Gates G0 and G1, nightly run | Report attached to every run |
| 4 Deployment | Management tools on a hosted VM, live dashboards | Public tools |
| 5 Portfolio | Documentation, architecture diagrams, case study, demo, public repository and reports on GitHub Pages | Deliverable |

## 12. Maintenance and approval
- Documents are versioned; a change of Vikunja version, scope or severity policy requires a new revision of the BRD, SRS and this plan.
- Approval of version 1.0: review of the rule list against the product documentation and the evidence, confirmation of the baseline test set, acceptance of the open items D-04 and D-05 as unverified.
