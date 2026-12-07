# Defect register

Vikunja v2.8.0 (`vikunja/vikunja:2.8.0`, source commit `6e788bf87cebe50e2b8d034b213fcf94ae5449ee`). Version 1.0, draft for review.

This is the **only** place where defects and documentation discrepancies are recorded. Requirements are in `docs/requirements/` (BRD, SRS), test strategy in the QAP, evidence in `docs/exploratory-testing/`. Each of those documents points here by identifier (`D-nn`); none of them repeats the details below.

## 1. Rules of this register
**Classification.** Every entry has one type.
| Type | Meaning |
|---|---|
| Defect | The product behaves differently from what its own specification or sound behaviour requires. |
| Documentation gap | The published documentation and the behaviour disagree and the behaviour is deliberate (read in the source). |
| To verify | A suspected defect whose evidence is incomplete. It is not counted as confirmed. |
| Candidate | A new observation that looks like a defect, waiting for review before it is confirmed. |
| Withdrawn | An entry that turned out not to be a defect. It stays listed so that its identifier is never reused. |

**Severity** (QAP section 8). P1 blocking (data exposure, data loss, service unusable); P2 major (main function broken, no workaround); P3 minor (secondary function, workaround exists); P4 cosmetic or documentation.

**Status.** Open, Confirmed, Explained (documentation gap understood), Candidate, Withdrawn; once a ticket exists: NEW, IN ANALYSIS, IN DEVELOPMENT, RESOLVED, TO RETEST, CLOSED (QAP section 8).

**Identifiers.** `D-nn`, assigned in order of discovery and never reused or renumbered. Findings (`F-nn`) are in `docs/exploratory-testing/findings.md`; requirements are `SRS-...`; tests are `TC-...`.

**Linking.** A test that checks the expected behaviour of a defect carries the tag `@D-nn` and is reported separately, so a known issue does not stop a quality gate (QAP section 8). The fields "Tests" and "Tracker" stay empty until the test or the ticket exists.

**Observations** that are not defects (differences worth knowing, recorded behaviour) are kept in section 5, with identifiers `O-nn`, so that this register holds defects only.

## 2. Summary
| Id | Type | Severity | Status | Title | Requirement |
|---|---|---|---|---|---|
| D-01 | Documentation gap | P4 | Explained | Project duplicate omits sub-projects, the help page says it includes them | SRS-F-013.4 |
| D-03 | Documentation gap | P4 | Explained | CSV import does not require a title mapping, the help page says it does | SRS-F-016.10 |
| D-04 | To verify | P4 | Open | Re-import of an export: documented POST answers 405, PUT works | SRS-F-017.4 |
| D-05 | To verify | P4 | Open | Re-import of an export duplicates the default Inbox and "My Open Tasks" | SRS-F-017.5 |
| D-06 | Defect | P4 | Confirmed | An API token can be created with an expiry date in the past | SRS-F-018.7 |
| D-07 | Candidate | P4 | Candidate | v2 authentication errors and unknown routes use the v1 error body, not RFC 9457 | SRS-F-001.5, SRS-F-020.4 |
| D-08 | To verify | P4 | Open | A repeat mode outside 0 to 2 is accepted | SRS-F-012.5 |
| D-09 | Documentation gap | P4 | Open | Export request promises an e-mail, the export is available immediately | SRS-F-017.2 |
| D-02 | Withdrawn | n/a | Withdrawn | Deleting the default Inbox project (intended for its owner) | SRS-F-014.7 |

Counts: 1 confirmed defect, 1 candidate, 3 to verify or open, 3 documentation gaps, 1 withdrawn.

## 3. Entries

### D-01 Project duplicate omits sub-projects
| Field | Value |
|---|---|
| Type, severity, status | Documentation gap, P4, Explained |
| Area | Projects: duplication |
| Requirement | SRS-F-013.4 (BR-15) |
| Found by | Exploratory testing, group 6 (nested projects), finding F-32 |
| Description | The help page says that duplicating a project includes its sub-projects. The duplicate contains the project, its tasks, views, buckets, task positions and background (and shares on request) but none of its sub-projects. |
| Expected (documentation) | Sub-projects are copied. |
| Actual | Sub-projects are not copied. |
| Reproduction | 1. Create a project with a sub-project. 2. Duplicate the parent (`PUT /api/v1/projects/{id}/duplicate`). 3. Read the new project's children: none. |
| Cause | `ProjectDuplicate.Create` has no step for children; its own API description does not promise them (`project_duplicate.go:82-189`). |
| Impact | A user who duplicates a project tree loses the structure silently. Workaround: duplicate each sub-project and move it. |
| Tests | Contract check in the integration suite (TC-INT) tagged `@D-01`; pending. |
| Tracker | Not created (documentation issue, upstream candidate). |
| Next action | Keep the behaviour as the specification (SRS-F-013.4); report the documentation upstream. |

### D-03 CSV import does not require a title mapping
| Field | Value |
|---|---|
| Type, severity, status | Documentation gap, P4, Explained |
| Area | Import: CSV |
| Requirement | SRS-F-016.10 (BR-18) |
| Found by | Exploratory testing, group 7 (import and export), finding F-37 |
| Description | The help page says the title is the only required mapping. The importer accepts a mapping with no title column, and a row with an empty or blank title becomes "Untitled Task". |
| Expected (documentation) | A mapping without a title is refused. |
| Actual | Accepted (HTTP 200); tasks are created as "Untitled Task". |
| Reproduction | 1. Upload a CSV and run the migrate step with a configuration that has no title mapping. 2. Wait for the run to finish. 3. The new project "Imported from CSV" holds the tasks titled "Untitled Task". |
| Cause | Deliberate fallback `if task.Title == "" { task.Title = "Untitled Task" }`; no rule requires the mapping (`csv.go:874-876`). |
| Impact | Low. Data is imported, with a placeholder title. |
| Tests | TC-INT (import cases), tagged `@D-03`; pending. |
| Tracker | Not created. |
| Next action | Keep as specified; report the documentation upstream. |

### D-04 Re-import of an export: documented verb is refused
| Field | Value |
|---|---|
| Type, severity, status | To verify, P4, Open |
| Area | Export and re-import |
| Requirement | SRS-F-017.4 (BR-19) |
| Found by | Exploration group 7, scenario 7.5, finding F-39 |
| Description | The v1 specification documents `POST /api/v1/migration/vikunja-file/migrate`. The server answers 405 to POST and accepts PUT. |
| Expected | The documented method works. |
| Actual | POST answers 405; PUT answers 200 and imports. |
| Reproduction | 1. Export the data of a user and download the archive. 2. Send the archive to the migrate route with POST: 405. 3. Send it with PUT: 200. |
| Cause | Not established: the route registration has not been read in the source. |
| Impact | A client written from the specification cannot re-import. |
| Tests | TC-INT export and re-import, tagged `@D-04`; pending. |
| Tracker | Not created. |
| Next action | Read the route registration in the source to decide between a specification error and a routing defect, then update this entry. |

### D-05 Re-import duplicates default objects
| Field | Value |
|---|---|
| Type, severity, status | To verify, P4, Open |
| Area | Export and re-import |
| Requirement | SRS-F-017.5 (BR-19) |
| Found by | Exploration group 7, scenario 7.5, finding F-39 |
| Description | After importing an export into a new user, the user has two Inbox projects and two "My Open Tasks" saved filters. |
| Expected | The default objects are not duplicated. |
| Actual | Two of each. |
| Reproduction | 1. Export user A. 2. Import the archive as a new user (PUT, see D-04). 3. List the projects and filters of that user: two "Inbox", two "My Open Tasks". |
| Cause | Not established: the import routine has not been read. |
| Impact | Cosmetic: duplicate default objects for the importing user. |
| Tests | TC-INT export and re-import, tagged `@D-05`; pending. |
| Tracker | Not created. |
| Next action | Read the import routine and repeat the scenario once more before confirming. |

### D-06 An API token can be created already expired
| Field | Value |
|---|---|
| Type, severity, status | Defect, P4, Confirmed |
| Area | Authentication: API tokens |
| Requirement | SRS-F-018.7 (BR-20) |
| Found by | Exploratory testing, group 8 (authentication), scenario 8.4, finding F-44 |
| Description | Creating an API token with an expiry date in the past is accepted. The expiry is only checked when the token is used. |
| Expected | Creation is refused (the expiry date must be in the future). |
| Actual | HTTP 201; the token is useless from its creation. |
| Reproduction | 1. `PUT /api/v1/tokens` with a valid permission group and `expires_at` set to a past date. 2. The answer is 201 and the token is created. |
| Cause | `ExpiresAt` is only `required`; its comparison with now happens at use time (`api_tokens.go:367`); no creation-time check. |
| Impact | Low: a token that is already expired is created and listed; creation gives no sign that it is useless. Behaviour of such a token at use was not exercised. |
| Tests | Integration case on tokens, tagged `@D-06`, asserting the expected refusal; pending. |
| Tracker | Not created; candidate for an upstream report. |
| Next action | Report upstream. |

### D-07 v2 authentication errors do not follow RFC 9457
| Field | Value |
|---|---|
| Type, severity, status | Candidate, P4, Candidate (confirmed by repeated observation; awaiting review) |
| Area | API v2: error handling |
| Requirement | SRS-F-001.5 (the 401 answer), SRS-F-020.4 (error shapes); SRS section 5 (to be corrected) |
| Found by | Contract probe against the running instance, on the day the contract suite was designed |
| Description | The v2 specification declares `VikunjaErrorModel` (RFC 9457, `application/problem+json`) for every error. A v2 request without a token, with a malformed token, or to an unknown path answers with the v1 body (`{code, message}` or `{message}`) and `application/json`. Other v2 errors (404, 422, 403) do follow the model. |
| Expected | A problem document with `title`, `status`, `detail` (and `code`). |
| Actual | No token: 401 `{"code": 11, "message": "missing, malformed, expired or otherwise invalid token provided"}`; unknown path: 404 `{"message": "Not Found"}`. Both `application/json`. |
| Reproduction | 1. `GET /api/v2/projects` without an Authorization header: 401 with the body above. 2. Same with `Authorization: Bearer xyz`. 3. `GET /api/v2/nothing-here` with a valid token: 404 `{"message": "Not Found"}`. |
| Cause | Not established. Likely the authentication middleware and the router answer before the v2 handler, which produces the problem document. |
| Impact | A v2 client that parses every error as a problem document fails on the most common error (expired session). |
| Tests | TC-CTR-03 rows 6 and 8, labelled "recorded" and tagged `@D-07`; pending. |
| Tracker | Not created; candidate for an upstream report. |
| Next action | Review. If accepted: status Confirmed, correct SRS section 5, read the middleware in the source, report upstream. |

### D-08 A repeat mode outside 0 to 2 is accepted
| Field | Value |
|---|---|
| Type, severity, status | To verify, P4, Open |
| Area | Tasks: repeating tasks |
| Requirement | SRS-F-012.5 (BR-14) |
| Found by | Exploratory testing, group 5 (tasks), finding F-23 |
| Description | The enumeration of the repeat mode is 0 to 2 (fixed interval, monthly, from the current date). The text of the specification mentions a value 3, and the product accepts it. |
| Expected | A value outside 0 to 2 is refused (validation error). |
| Actual | Value 3 accepted. |
| Reproduction | 1. Create a task with `repeat_after` set and `repeat_mode` 3. 2. The request is accepted (no validation error). |
| Cause | Not established (validation of the field not read). |
| Impact | Not assessed: the behaviour of a task with such a mode on completion is unknown. |
| Tests | Integration case on repeating tasks, tagged `@D-08`; pending. |
| Tracker | Not created. |
| Next action | Read the validation and the completion logic; decide between a specification text error and a missing validation. |

### D-09 Export message promises an e-mail
| Field | Value |
|---|---|
| Type, severity, status | Documentation gap, P4, Open |
| Area | Export |
| Requirement | SRS-F-017.2 (BR-19) |
| Found by | Exploration group 7, scenario 7.5, finding F-38 |
| Description | Requesting an export answers "We will send you an email when it's ready", but the export is available immediately through the status and the download. No mail server is configured in the test environment. |
| Expected | Either an e-mail is sent or the message does not promise one. |
| Actual | The export is ready at once; the e-mail cannot be observed. |
| Reproduction | 1. Request an export with the account password: 200 and the message. 2. Read the export status at once: id, size and an expiry 7 days ahead. |
| Cause | Not established; the message may be correct when a mail server is configured. |
| Impact | Cosmetic. |
| Tests | None (the e-mail cannot be tested in this environment, BRD section 8). |
| Tracker | Not created. |
| Next action | Check the source for the message and its condition, then close or reclassify. |

## 4. Withdrawn entries
### D-02 Deleting the default Inbox project
| Field | Value |
|---|---|
| Type, status | Withdrawn |
| Reason | Observed: the owner can delete the default Inbox project (the default project setting is then cleared), but cannot archive it (412, code 3013). The source shows this is intended: the comment of `trashProject` states "Owners may trash their own default project, nobody else's" (`project_trash.go:55`; archive is blocked by `isDefaultProject`, `project.go:1215`). |
| Requirement | SRS-F-014.7 and SRS-F-015.5 describe the intended behaviour. |
| Finding | F-33 |

## 5. Observations (not defects)
Recorded behaviour that is worth knowing and that tests pin as "recorded", but that violates no requirement and no specification.
| Id | Observation | Where used |
|---|---|---|
| O-01 | v2 403 answers `application/problem+json` without a Vikunja `code`; v1 answers `{code: 0, message}`. | TC-CTR-03 row 7 |
| O-02 | `per_page=0` and `page=0` are accepted by v1 (defaults), refused by v2 (422). Negative or non-numeric `per_page` is refused by both. | TC-CTR-02 steps 7, 9, 10, 11 |
| O-03 | v1 answers a page past the last with `[]` and `x-pagination-total-pages: 0` (2 in range). | TC-CTR-02 step 11 |
| O-04 | The v1 task update response omits the labels (`null`) although they are kept; a re-read returns them. | TC-CTR-04 step 3 |
| O-05 | v1 project creation returns `null` for `background_information` and `max_permission`, which the v1 specification does not declare nullable. | TC-CTR-01 step 3 |
| O-06 | v1 paging errors answer `{message}` without a `code`. | TC-CTR-02 step 10 |
| O-07 | Import creates a new project "Imported from CSV" on every run, even when one exists. | SRS-F-016.5 |

## 6. Corrections to other documents decided here
| Document | Correction | Status |
|---|---|---|
| SRS section 5 | The sentence "v2 bodies are `{code?, title, detail, status}`" does not hold for 401 and unknown routes (D-07). | Proposed, after D-07 is reviewed |
| BRD section 9 | The register moved to this document; the section keeps a pointer. | Done |
| QAP section 8 | "Documented in BRD section 9" now points here. | Done |
