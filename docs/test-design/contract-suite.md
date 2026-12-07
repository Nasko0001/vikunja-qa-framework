# Test design: Level 1 contract suite (TC-CTR-01 to TC-CTR-04)

Status: version 1.1, probe results integrated, ready for review. Sources: QAP section 7, SRS-F-020, OpenAPI v1 (Swagger 2.0) and v2 (OpenAPI 3.1) served by the instance, and a contract probe run against v2.8.0 on 2026-11-23.

## 1. Objective and scope
Show that what the instance sends and accepts matches its published contract and the client-facing rules of SRS-F-020. A contract failure means every client written from the specification is wrong, so this level gates integration (QAP section 5: 0 failures on contract and error-shape cases).

In scope: resources `Project` and `Task` on v1 and v2, list responses (v1 array with headers, v2 envelope), error bodies, update semantics, public serving of both specifications.
Out of scope: permissions, sharing, buckets and the other endpoints (Level 2).

## 2. Oracle and technique
| Question | Decision | Reason |
|---|---|---|
| Where does the expected shape come from? | The specification **served by the instance** (`/api/v1/docs.json`, `/api/v2/openapi.json`, also `/api/v2/openapi.yaml`), fetched at the start of the suite. | Testing the served contract tests F-020.6 at the same time and avoids a stale oracle. |
| How is it validated? | Hand-written **strict Zod schemas** (`ProjectV1`, `ProjectV2`, `TaskV1`, `TaskV2`, `ErrorV1`, `ErrorV2`, `PaginatedTaskV2`) plus a **drift guard** comparing each schema's keys with the properties of the served specification. | Zod is the QAP tool; a drift guard stops a schema from silently diverging. |
| Strictness | v2 schemas `strict()` (the v2 spec sets `additionalProperties: false`); v1 schemas accept extra keys but report them. | Follow what each specification promises. |
| Required fields | Neither specification declares `required`. Tests assert type when present plus the fields the SRS depends on (`id`, `title`, `project_id`, `done`, `created`, `updated`). | An invented required list would assert what nobody promised. |
| Kind of expectation | Every expected value is labelled **specified** (stated by the SRS or a specification) or **recorded** (observed by the probe, not promised anywhere). The label is an Allure label `behaviour`. | A failure of a specified value is a defect candidate; a failure of a recorded value is a change to review. |
| Techniques | Equivalence partitioning (minimal versus populated resource), boundary values (page size 0, 1, 50, 51, 1000; page 0, last, last+1), decision table for errors. | ISTQB, QAP section 3. |

## 3. What the probe established
| Open point of version 1.0 | Result |
|---|---|
| Specification URLs | v1 `/api/v1/docs.json` (200, `application/json`); v2 `/api/v2/openapi.json` (200, `application/openapi+json`) and `/api/v2/openapi.yaml`; both without a token. |
| v2 empty title | An empty string answers **422** `application/problem+json` with `errors[0]` `{location: "body.title", message: "expected length >= 1"}` and **no Vikunja code**. A body with the title absent answers **400** with code **4001**. v1 answers 400, code 4001, in both cases. |
| Paging inputs | See the matrices in TC-CTR-02: v1 is lenient for 0, strict for negative and text; v2 is strict for all three. |
| Bulk fixture | `POST /api/v2/projects/{id}/tasks/bulk` with `{"tasks":[...]}` creates up to 100 tasks atomically in one call (201, `{"tasks":[...]}`): the 55-task fixture costs one call. |
| Empty collections | v1 empty list is `[]` with headers `x-pagination-result-count: 0` and `x-pagination-total-pages: 0`; v2 empty `items` is `[]` (not null). |

Observations beyond the open points (none is a failed requirement; the ones that are not defects are kept as O-01 to O-07 in `docs/defects/DEFECT-REGISTER.md`, section 5):
| Id | Observation | Treatment |
|---|---|---|
| N-1 | **v2 authentication errors do not follow RFC 9457.** No token, a malformed token and an unknown v2 route answer with the v1 body `{code, message}` (or `{message}`) and `application/json`; the v2 specification declares `VikunjaErrorModel` for every error. | Registered as candidate **D-07** in the defect register. The test asserts the observed shape, labelled recorded, and links the defect. |
| N-2 | v2 403 answers `problem+json` but carries **no `code`**, while v1 answers `{code: 0, message}`. | Recorded in TC-CTR-03; SRS-F-001.1 mentions "v1 codes 0 or 7003", consistent. |
| N-3 | `per_page=0` and `page=0` are accepted by v1 (defaults) and refused by v2 (422). | Recorded difference in TC-CTR-02. |
| N-4 | v1 out-of-range page answers `[]` with `total-pages: 0` (in range: 2). | Recorded; the headers are not usable to detect "past the end". |
| N-5 | The v1 task update response omits the labels (`null`) although they are kept (a re-read returns them). | TC-CTR-04 re-reads the task and never trusts the update response. |
| N-6 | v1 project create returns `null` for `background_information` and `max_permission` although the v1 specification does not declare them nullable. | `ProjectV1` accepts null on those two fields and the test notes it as an informational deviation. |
| N-7 | Wrong paging values on v1 answer `{message}` without a `code`. | Recorded in TC-CTR-02. |
| N-8 | SRS section 5 says v2 bodies are `{code?, title, detail, status}`, which is false for 401 and unknown routes (N-1). | Proposed correction after D-07 is accepted. |

## 4. Data (QAP section 4 rules)
- User A owns everything; user B is used only for the 403 row of TC-CTR-03. Tokens come from globalSetup (no sign-in in these tests).
- All data is `[TEST] ctr ...` and removed in teardown.
- **Fixture F1** (TC-CTR-01, 03, 04): one project, one minimal task (title only), one populated task (description, priority 3, percent_done 0.5, due date 2030-01-02T10:00:00Z, hex colour `ff0000`, one label).
- **Fixture F2** (TC-CTR-02): one project holding 55 tasks created with one v2 bulk call; read-only afterwards.
- **Fixture F3** (TC-CTR-02, empty list): one project with no task.

## 5. Test cases
Format: identifier, title, priority, level, requirements, preconditions, steps with expected results, teardown. The same fields go into SquashTM (test case, steps, expected results).

### TC-CTR-01 v1 projects and tasks conform to the specification
Priority P2. Level L1. Requirements: SRS-F-020.6, SRS-NF-007. Business rule: none (client contract).
Preconditions: smoke suite passed; user A signed in.
| Step | Action | Expected result | Kind |
|---|---|---|---|
| 1 | `GET /api/v1/docs.json` without a token | 200, `application/json`, Swagger 2.0 document, definitions `models.Project` and `models.Task` present | specified |
| 2 | Drift guard on `models.Project` and `models.Task` | every property of the specification is known to `ProjectV1` / `TaskV1`, and every schema key exists in the specification | specified |
| 3 | `PUT /api/v1/projects` (F1), then `GET /api/v1/projects/{id}` and `GET /api/v1/projects` | 201, 200, 200; each body satisfies `ProjectV1`; the project appears in the list; `background_information` and `max_permission` may be null (N-6) | specified; null recorded |
| 4 | Create the minimal task, `GET /api/v1/tasks/{id}` | 201, 200; body satisfies `TaskV1`; unset dates equal `0001-01-01T00:00:00Z`; `labels` null or empty | specified; zero date recorded |
| 5 | Create the populated task, read it, `GET /api/v1/projects/{id}/tasks` | 201, 200, 200; every value sent comes back with the declared type; list is an array of `TaskV1`; headers `x-pagination-result-count` and `x-pagination-total-pages` are numeric | specified |
| 6 | List an empty project (F3) | 200, body `[]`, `x-pagination-result-count: 0`, `x-pagination-total-pages: 0` | recorded |
Teardown: delete the projects (v1 `DELETE /projects/{id}`).

### TC-CTR-02 v2 conformance, list envelope and page cap
Priority P2. Level L1. Requirements: SRS-F-020.3, SRS-F-020.6, SRS-NF-007.
Preconditions: smoke suite passed; fixture F2 (55 tasks, one bulk call) and F3 exist.
| Step | Action | Expected result | Kind |
|---|---|---|---|
| 1 | `GET /api/v2/openapi.json` and `/api/v2/openapi.yaml` without a token | 200 both, `application/openapi+json` and `application/openapi+yaml`, OpenAPI 3.1, schemas `Task`, `Project`, `PaginatedTask`, `VikunjaErrorModel` present | specified |
| 2 | Drift guard on `Project`, `Task`, `TaskReadOneBody`, `PaginatedTask`, `VikunjaErrorModel` | schema keys equal specification properties | specified |
| 3 | `POST /api/v2/projects` then `GET` it; `POST /api/v2/projects/{id}/tasks` then `GET` it | 201, 200, 201, 200; bodies satisfy `ProjectV2` and `TaskV2` (create) and `TaskReadOneBody` (task read: `Task` plus `max_permission`), strict, `$schema` allowed | specified |
| 4 | Bulk create the 55 tasks (F2) | 201, body `{tasks: [...]}` with 55 entries | recorded |
| 5 | v2 list of F2 with `per_page` 1, 50, 51, 1000 | `items.length` is 1, 50, **50, 50**; `per_page` echoed is 1, 50, 50, 50; `total` 55; `total_pages` 55, 2, 2, 2; keys exactly `$schema, items, page, per_page, total, total_pages` | cap and envelope specified; values recorded |
| 6 | v2 list pages 1, 2, 3, 99 with `per_page=50` | items 50, 5, 0, 0; `items` is `[]` (never null); `total_pages` 2 on every page | recorded |
| 7 | v2 list with `per_page` 0, -1, `abc`, and `page=0` | 422 `problem+json` with `errors[]` | recorded |
| 8 | v2 list of the empty project (F3) | 200, `items: []`, `total: 0`, `total_pages: 0`, `page: 1`, `per_page: 50` | recorded |
| 9 | v1 list of F2 with `per_page` 1, 50, 51, 1000, 0 | array lengths 1, 50, **50, 50, 50**; `x-pagination-total-pages` 55, 2, 2, 2, 2 | cap specified; rest recorded |
| 10 | v1 list with `per_page=-1` and `abc` | 400, body `{message}` without a code (N-7): "Per page amount cannot be negative." / "Bad per page amount requested." | recorded |
| 11 | v1 list pages 0, 2, 3, 99 with `per_page=50` | 50 (page 0 behaves as page 1), 5, 0, 0 items; for pages 3 and 99 `x-pagination-total-pages` is `0` (N-4) | recorded |
Teardown: delete the projects.

### TC-CTR-03 Error shapes and codes, v1 versus v2
Priority P2. Level L1. Requirements: SRS-F-020.4, SRS-F-020.5, SRS-F-014.2, SRS-F-001.5. Business rules: BR-16, BR-01 (shape of the answers only).
Preconditions: F1 project; one task created and then deleted (trash); user B signed in.
Decision table, each row on v1 and v2:
| # | Condition | v1 expected | v2 expected | Kind |
|---|---|---|---|---|
| 1 | Create a task with an empty title `""` | 400, `{code: 4001, message}` | 422, `application/problem+json`, `status: 422`, `errors[0].location` `body.title` | specified (400/4001 and 422); body recorded |
| 2 | Create a task with no `title` field | 400, code 4001 | 400, `code: 4001`, `status: 400`, `title` "Bad Request" | recorded |
| 3 | Read a task that never existed | 404, code 4002 | 404, `code: 4002`, `status: 404` | specified (same code on both) |
| 4 | Read a project that never existed | 404, code 3001 | 404, `code: 3001`, `status: 404` | specified (same code on both) |
| 5 | Read a deleted task | 404, code 4040, `details` with `id, project_id, deleted_at, deleted_by, can_restore` | the same plus `status`, `title` | specified (4040); details recorded |
| 6 | Call without a token; with a malformed token | 401, `{code: 11, message}` | 401, **the same v1 body** `application/json` (N-1, D-07 candidate) | code 11 specified; v2 shape recorded |
| 7 | Read user A's project as user B | 403, `{code: 0, message}` | 403, `problem+json`, `status: 403`, no `code` (N-2) | 403 specified; bodies recorded |
| 8 | Unknown v2 path | n/a | 404, `{message: "Not Found"}` `application/json` (N-1) | recorded |
| 9 | Create a project and a task | 201 both | 201 both | specified |
| 10 | Delete a task | 200, `{message: "Successfully deleted."}` | 204, empty body | specified; message recorded |
Assertions on every v1 error body: satisfies `ErrorV1` (`code` and `message`; `details` optional). On every v2 `problem+json` body: satisfies `ErrorV2`, and `status` equals the HTTP status. Row 3 and 4 also assert that the Vikunja code of v1 equals that of v2.
Teardown: delete the project (the trashed task goes with it).

### TC-CTR-04 v1 update replaces, v2 PATCH is partial
Priority **P1**. Level L1. Requirements: SRS-F-020.1, SRS-F-020.2. Business rule: none (client contract); risk R-03 (data loss).
Preconditions: F1 project, a label.
Data: populated task template T = title, description `<p>d</p>`, priority 3, percent_done 0.5, due date 2030-01-02T10:00:00Z, hex colour `ff0000`, and the label.
| Step | Action | Expected result | Kind |
|---|---|---|---|
| 1 | Create task T1 from T; attach the label | 201; label attached | precondition |
| 2 | `POST /api/v1/tasks/{T1}` with only `{title: "renamed"}` | 200 | specified |
| 3 | Re-read T1 with `GET /api/v1/tasks/{T1}` (never trust the update response, N-5) | title "renamed"; **description empty, priority 0, percent_done 0, due date `0001-01-01T00:00:00Z`, hex colour empty**; **label still attached** | specified (replace, label exception) |
| 4 | Create task T2 from T; attach the label | 201 | precondition |
| 5 | `PATCH /api/v2/tasks/{T2}` with `{priority: 5}` | 200 | specified |
| 6 | Re-read T2 with `GET /api/v2/tasks/{T2}` | **priority 5; title, description, percent_done, due date, hex colour and label unchanged** | specified |
| 7 | `PATCH /api/v2/tasks/{T2}` with `{description: ""}`, re-read | description empty; priority still 5 and all other fields unchanged (sent-empty differs from not-sent) | specified |
| 8 | `PATCH /api/v2/tasks/{T2}` with `{}` (empty body), re-read | **304 Not Modified** and nothing changed | recorded (observed at implementation) |
Teardown: delete the project and the label.
Note: `PUT /api/v2/tasks/{id}` is not tested, the SRS does not define it.

## 6. Traceability
| Case | Clauses | Business rule | Priority | Risk |
|---|---|---|---|---|
| TC-CTR-01 | SRS-F-020.6, SRS-NF-007 | (client contract) | P2 | R-07 |
| TC-CTR-02 | SRS-F-020.3, SRS-F-020.6, SRS-NF-007 | (client contract) | P2 | R-07 |
| TC-CTR-03 | SRS-F-020.4, SRS-F-020.5, SRS-F-014.2, SRS-F-001.5 | (client contract), BR-16, BR-01 | P2 | R-07 |
| TC-CTR-04 | SRS-F-020.1, SRS-F-020.2 | (client contract) | P1 | R-03 |
Every clause of SRS-F-020 (six) is covered; additions to the QAP row set are SRS-F-020.6 and SRS-NF-007 on TC-CTR-02, and SRS-F-014.2 and SRS-F-001.5 on TC-CTR-03. By the links in `LINKS.md`, SRS-F-020.4 and SRS-F-014.1 share the delete answer: TC-CTR-03 row 10 gives evidence for both, and the QAP should cite SRS-F-014.1 on it.

## 7. Entry, exit and cost
- Entry: smoke suite green; instance reports v2.8.0 (globalSetup).
- Exit: four cases green; no deviation left unexplained. A deviation is a defect (D-nn with evidence) or a correction of the schema, never a silent loosening.
- Cost: about 70 HTTP calls, no sign-in, under 15 seconds.

## 8. Risks
| Risk | Control |
|---|---|
| Schemas copy current behaviour and can never fail | Schemas derive from the specification and the drift guard compares them; recorded values carry the `recorded` label |
| Recorded behaviour changes in a later version | The version is pinned; a failure of a recorded value is reviewed, not treated as a regression automatically |
| 55-task fixture slows the run | One bulk call; read-only; created once per run |

## 9. Decisions to take before coding
1. Review **D-07** (v2 authentication errors use the v1 body), now a candidate in the defect register, and decide on the correction of SRS section 5 (N-8). The test references D-07.
2. Add the clause references of section 6 to the QAP baseline table.
3. Accept the `specified` / `recorded` labelling as the triage rule.
