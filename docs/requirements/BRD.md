# Business Requirements Document (BRD)

## Vikunja task management platform: quality assurance engagement

| Field | Value |
|---|---|
| Document | BRD |
| Version | 1.0 (draft for review) |
| Date | 2026-11-21 |
| System under test | Vikunja **v2.8.0** (`vikunja/vikunja:2.8.0`, source commit `6e788bf87cebe50e2b8d034b213fcf94ae5449ee`), PostgreSQL 18 |
| Interfaces in scope | REST API v1 (`/api/v1`) and REST API v2 (`/api/v2`); web application for end-to-end flows |
| Companion documents | SRS (functional and non-functional requirements), QAP (test strategy), `docs/exploratory-testing/` (evidence) |
| Evidence references | `F-nn` identifies a finding in `docs/exploratory-testing/findings.md`; `D-nn` identifies an entry of the defect register (`docs/defects/DEFECT-REGISTER.md`) |

## 1. Purpose

This document states **what Vikunja must do for its users**, as established by its documentation, by exploratory testing of the running application and by reading its public source. It is the business-level reference from which the SRS derives verifiable requirements and the QAP derives the test strategy. It describes the behaviour of one pinned version; any later version requires a review of this document.

## 2. Background and context

Vikunja is an open-source, self-hosted task management application. Users organise work in projects (which can be nested), plan tasks, run Kanban boards, collaborate through shares and teams, import and export data, and access everything through a web application and two REST APIs. The product documentation was incomplete in several areas (permission inheritance, relation rules, bucket limits, brute-force protection, import behaviour), so the rules below were **established by observation and confirmed against the source** wherever possible.

The engagement objective is to design and build a multi-level automated test framework with full traceability from requirement to test case to result to defect.

## 3. Scope

### 3.1 In scope
- Projects and sub-projects: creation, nesting, moving, archiving, duplication.
- Tasks: fields, repeating tasks, relations, assignees, labels, duplication.
- Kanban views: buckets, default and done buckets, work-in-progress limits.
- Collaboration: user shares, team shares, link shares, permission levels, inheritance.
- Trash and recovery of tasks and projects.
- CSV import, data export and re-import.
- Authentication, sessions, API tokens, rate limiting and account lock.
- Behavioural differences between API v1 and API v2 that affect clients.

### 3.2 Out of scope
Webhooks, CalDAV and iCal feeds, TOTP, OpenID Connect and LDAP authentication, task attachments and comments (beyond their treatment in duplication), reactions, time entries, bots, notifications and e-mail delivery, the embedded MCP server, the plugin system, instance administration routes, the visual design of the web application, internationalisation, and performance service levels (only baselines are measured). Third-party importers other than CSV and the Vikunja export format are excluded.

## 4. Actors
| Actor | Description |
|---|---|
| Account holder | Registered user who owns projects and tasks. |
| Collaborator | User who holds a share on a project at read, read and write, or admin level (directly, through a team, or inherited from an ancestor project). |
| Team member | User belonging to a team; a team member may carry the team administrator flag, which manages membership only. |
| Link-share visitor | Person using a share link, with or without an account, limited to the link's permission level. |
| Instance administrator | Operator with access to every project of the instance. |
| System scheduler | Background jobs for trash retention, export expiry, session cleanup, token-expiry checks and reminders. |

## 5. Business processes
| Id | Process | Summary |
|---|---|---|
| BP-01 | Organise work in projects | Create projects, nest them under parents, move them, archive them, duplicate them. |
| BP-02 | Plan and track tasks | Create tasks with dates, priority and progress; repeat them; relate them; assign them; duplicate them. |
| BP-03 | Run a Kanban workflow | Move tasks across buckets; completion and bucket stay consistent; buckets can cap work in progress. |
| BP-04 | Collaborate and share | Share projects with users, teams or links at three permission levels; revoke access. |
| BP-05 | Recover deleted work | Deleted tasks and projects go to a trash and can be restored within the retention period. |
| BP-06 | Move data in and out | Import tasks from CSV; export all personal data; re-import an export. |
| BP-07 | Access the system securely | Register, sign in, hold sessions and tokens, and be protected against guessing. |

## 6. Business rules
Status values: **Confirmed** (observed on the running application and matching the source), **Source-confirmed** (read in the source, not exercised end to end), **Observed** (behaviour recorded, source not read).

| Id | Process | Title | Description | Evidence | Status |
|---|---|---|---|---|
| BR-01 | BP-04 | Users see only their own data | Each person works in a private space. They can look at, change, delete or search only the projects and tasks they created or that someone shared with them. Everything else is refused, and the refusal reveals nothing about what is behind it.<br>**Rule:** A user can read, change, delete or search only the projects and tasks they own or hold a share on. All other requests are refused without disclosing content (HTTP 403, or 401 without a valid token). | F-01, F-02 | Confirmed |
| BR-02 | BP-04 | Three kinds and three levels of sharing | A project can be shared with one person, with a team or through a web link, and every share has one of three levels: read only, read and write, or administrator. A level means the same thing whichever kind of share it comes from.<br>**Rule:** Shares exist in three kinds (user, team, link) and three levels: read (0), read and write (1), admin (2). The levels mean the same for every kind. | F-04 | Confirmed |
| BR-03 | BP-04 | What each permission level allows | Read only lets a person view. Read and write adds creating, changing and deleting tasks and their content. Administrator adds managing the sharing and deleting or restoring the project. The creator of a project always has full rights, and operators of the whole installation can reach every project.<br>**Rule:** Permissions by operation: read allows viewing; read and write adds creating, editing and deleting tasks and content; admin adds managing shares and deleting or restoring the project. The owner always has admin rights. Instance administrators bypass project permissions. | F-05, F-06, F-50 | Confirmed (instance-admin part Source-confirmed) |
| BR-04 | BP-04 | Sharing is managed by admins and takes effect at once | Only administrators and the owner can manage sharing and see the list of web links. A web link cannot be edited: it is deleted and a new one is created. A link may be protected with a password. Removing any share (person, team or link) cuts access immediately.<br>**Rule:** Only admins and the owner manage sharing and list link shares. A link share cannot be edited, only deleted and recreated; it may be password-protected; revoking a user, team or link share takes effect immediately. | F-07, F-09 | Confirmed |
| BR-05 | BP-04 | Team administrator manages only the team | Teams have a 'team administrator' flag. It lets that person add and remove team members. It gives no extra rights on the projects the team has been given.<br>**Rule:** The team administrator flag manages team membership only and grants no rights on projects. | F-08 | Confirmed |
| BR-06 | BP-04 | Access flows down the project tree | Projects can be nested. Sharing a parent project shares everything below it. Sharing a sub-project never exposes the project above it. When a person has two different levels in the same branch, the closest one applies, except that an inherited administrator level can never be lowered by a weaker one below it.<br>**Rule:** Access flows downward through the project hierarchy: a share on a parent gives access to all descendants; a share on a child does not give access to its ancestors. Below admin, the nearest grant wins; an inherited admin grant cannot be lowered by a closer grant. | F-29, F-48 | Confirmed |
| BR-07 | BP-04 | Cleanup when access is lost | When a person loses access to a project, the system removes their assignments to its tasks, their notification subscriptions and the automatic notifications (webhooks) they created there. This also applies to the projects below it, so nobody stays responsible for work they can no longer see.<br>**Rule:** When a user loses access to a project, their task assignments, task and project subscriptions and the webhooks they created in that project and its descendants are removed. | F-11, F-51 | Confirmed (assignments); Source-confirmed (subscriptions, webhooks) |
| BR-08 | BP-02 | Task assignment needs access | A task can be assigned only to a person who has access to its project. Assigning the same person twice, or someone who does not exist, is refused.<br>**Rule:** A user can be assigned to a task only if they have access to the task's project; assigning the same user twice or a non-existing user is refused. | F-10 | Confirmed |
| BR-09 | BP-02 | Task relations are consistent and cycle-safe | Tasks can be linked in eleven ways (for example subtask and parent, blocking and blocked, duplicate of). Creating a link also creates its opposite on the other task, and deleting a link or either task removes both sides. A task cannot be linked to itself, a link cannot be created twice, and the person must have access to both tasks. Loops are refused for subtask and parent links only.<br>**Rule:** Task relations come in eleven kinds; creating one creates its opposite automatically, and deleting a relation or either task removes both sides. A task cannot be related to itself, an existing relation cannot be recreated, and both tasks must be accessible to the caller. Cycles are refused for subtask and parent relations only. | F-12, F-13, F-14, F-49 | Confirmed |
| BR-10 | BP-01 | Valid project hierarchy | A project cannot be its own parent or create a loop in the tree. A project can only be placed under a parent where the person is allowed to write. No limit on depth was found up to twelve levels.<br>**Rule:** A project cannot be its own parent or create a cycle in the hierarchy; a project can be placed only under a parent the caller can write to; no nesting depth limit was observed up to 12 levels. | F-28, F-31 | Confirmed |
| BR-11 | BP-03 | Kanban board columns | Every board has a default column that receives new tasks and a done column for finished work. Deleting a column moves its tasks to the default column, and the last remaining column of a board can never be deleted.<br>**Rule:** Each Kanban view has a default bucket and a done bucket. New tasks land in the default bucket; deleting a bucket moves its tasks to the default bucket; the last bucket of a view cannot be deleted. | F-15, F-16, F-17 | Confirmed |
| BR-12 | BP-03 | Done state and done column stay in step | A task is 'done' exactly when it is in the done column. Moving a card into the done column completes it, completing a task moves it there, and reopening it moves it back to the default column.<br>**Rule:** A task's done state and the done bucket stay consistent in both directions: moving into the done bucket marks the task done; marking it done moves it there; un-marking it moves it back to the default bucket. | F-18 | Confirmed |
| BR-13 | BP-03 | Limits on work in progress | A board column can have a limit on the number of tasks. A full column refuses more tasks, whether they are moved in or created there, on both versions of the interface. Changing the order inside a full column is still allowed.<br>**Rule:** A bucket with a limit refuses additional tasks, whether moved in or created there, through both API versions. Reordering inside a full bucket is allowed. | F-19 | Confirmed |
| BR-14 | BP-02 | Repeating tasks reschedule themselves | When a repeating task is completed, its dates move forward and the same task is reopened instead of creating a new one. There are three modes: fixed interval, monthly (the day is cut to the length of the month, so 31 January becomes 28 February and then 28 March) and counted from the completion date.<br>**Rule:** Completing a repeating task moves its dates forward and reopens it without creating a new task. Modes: fixed interval; monthly (the day is clamped to the month length, so January 31 becomes February 28 and then March 28); from the completion date. | F-23 | Confirmed |
| BR-15 | BP-01, BP-02 | Duplicating tasks and projects | Copying a task keeps its main details, labels, assignees and reminders, but not its comments or links, and adds a 'copied from' link to the original. Copying a project keeps the project, its tasks, views, columns, task positions and background. Shares are copied only when asked for, and sub-projects are not copied.<br>**Rule:** Duplicating a task copies its fields, labels, assignees and reminders but not its comments or relations, and adds a "copied from" relation. Duplicating a project copies the project, tasks, views, buckets, task positions and background; shares are copied only on request; sub-projects are not copied. | F-24, F-32, F-52 | Confirmed (task); Confirmed for sub-projects, Source-confirmed for the rest of the project duplicate |
| BR-16 | BP-05 | Trash and recovery | Deleting a task or project moves it to a trash, where it cannot be read until it is restored (restoring needs administrator rights on the project). Deleting a project hides everything below it until the parent is restored. Items stay in the trash for 30 days, and can also be deleted permanently. Owners may delete their default Inbox project.<br>**Rule:** Deleting a task or project moves it to the trash; it is unreadable until restored (restore requires admin on the project). Deleting a project hides its descendants and their tasks until the parent is restored. Trash retention is 30 days; permanent deletion is possible. Owners may delete their default Inbox project. | F-25, F-26, F-33 | Confirmed (retention period Source-confirmed) |
| BR-17 | BP-01 | Archiving projects | Archiving a project archives every project below it and makes the tree read-only: tasks cannot be created, edited or deleted. Archived projects are hidden from the normal lists, and the default Inbox project cannot be archived.<br>**Rule:** Archiving a project archives all its descendants and makes the tree read-only (task creation, editing and deletion are refused); archived projects are hidden from default lists; the default Inbox project cannot be archived. | F-30, F-33 | Confirmed |
| BR-18 | BP-06 | CSV import | Tasks can be imported from a CSV file in three steps: detect the file layout, preview the result, then import. The import runs in the background, only one import per person at a time, and every import creates a new project 'Imported from CSV' for rows without a project. Priority words become numbers, certain words mean 'done', and a row without a title gets the title 'Untitled Task'.<br>**Rule:** CSV import has three steps (detect, preview, migrate), runs asynchronously, allows one run at a time per user, and creates a new project named "Imported from CSV" for rows without a project. Priority words low, medium, high and urgent map to 2, 3, 4 and 5 and numbers are limited to 0 to 5; the words true, yes, 1, done and completed mean done; a task without a title receives the title "Untitled Task". | F-34, F-35, F-36, F-37 | Confirmed |
| BR-19 | BP-06 | Data export and re-import | A person can export all their data after typing their password again. The export is available for 7 days, contains projects, tasks, attachments and saved filters but no passwords or tokens, and the format can be imported again.<br>**Rule:** A data export requires the account password, is available for 7 days, and contains projects, tasks, attachments and saved filters but no credentials; the export format can be re-imported. | F-38, F-39 | Confirmed |
| BR-20 | BP-07 | Safe sign-in, sessions and API tokens | Signing in with a wrong password and signing in with an unknown user look exactly the same, so account names cannot be discovered. A sign-in session lasts 10 minutes and is renewed with a protected cookie. API tokens for programs are limited to chosen areas, shown only once, can be cancelled and stop working after their expiry date.<br>**Rule:** Sign-in with a wrong password and with an unknown user are indistinguishable. Session tokens last 10 minutes and are renewed with an HttpOnly refresh cookie. API tokens are scoped to route groups, shown once, revocable, and rejected after their expiry date. | F-40, F-42, F-43 | Confirmed |
| BR-21 | BP-07 | Protection against password guessing | Sign-in and registration are limited per internet address: the eleventh attempt in a minute (ten are allowed) is answered 'too many requests' with a waiting time. After ten failed sign-ins in a row the account is locked, its sessions are ended, a password-reset token is created and a password reset unlocks the account.<br>**Rule:** Sign-in and registration are limited per IP address (ten attempts per minute are allowed; the 11th is answered HTTP 429 with a retry delay). After 10 consecutive failed sign-ins an account is locked, its sessions are revoked, a password-reset token is issued and the lock is cleared by a password reset. | F-41 | Confirmed |

Data constraints that are **not** business rules: the page size is capped at 50 by the server (F-27); priority (0 to 5) and progress (0 to 100) ranges are conventions of the user interface and the importer, and the API accepts and stores other values (F-21).

## 7. Risks
| Id | Risk | Related rules | Test emphasis |
|---|---|---|---|
| R-01 | Data of one user becomes visible or modifiable to another user. | BR-01, BR-02, BR-06 | Isolation and permission matrices on every level |
| R-02 | A share, team or inherited grant gives more rights than intended. | BR-03, BR-04, BR-05, BR-06 | Decision tables over kind, level and hierarchy |
| R-03 | Data loss through updates, deletions or access loss. | BR-07, BR-15, BR-16 | Update semantics (v1 replace versus v2 patch), trash and restore, cleanup after access loss |
| R-04 | Imports corrupt, misplace or silently alter data. | BR-18, BR-19 | Mapping, boundary values, repeated and concurrent imports |
| R-05 | Account takeover through guessing, or lock-out of legitimate users. | BR-20, BR-21 | Rate limit and lock behaviour with disposable accounts |
| R-06 | Concurrent creation or updates produce errors or inconsistent state. | BR-11, BR-13 | Load and concurrency scenarios |
| R-07 | Published documentation and behaviour diverge, so clients rely on wrong assumptions. | all | Defect register (`docs/defects/DEFECT-REGISTER.md`) |

## 8. Assumptions and constraints
1. The behaviour documented here is that of v2.8.0 as deployed through the official image, with PostgreSQL, registration enabled and no mail server configured.
2. E-mail based flows (password reset, export notification) cannot be exercised end to end; lock recovery in tests uses the database.
3. Authentication calls are limited to 10 per minute per IP address, accounts lock after repeated failures, and sessions last 10 minutes; test fixtures must reuse users and tokens.
4. Imports are asynchronous and must be awaited by polling the migration status.
5. Registered users and sessions cannot be removed through the API; test data uses unique prefixes and the environment is reset between campaigns.
6. The v1 task update replaces the whole task, while v2 updates only the fields sent; clients and tests must use the correct semantics.

## 9. Defects and documentation discrepancies
Defects, documentation gaps and open verifications are kept in one document, the **defect register** (`docs/defects/DEFECT-REGISTER.md`), identified `D-nn`. They are not requirements and are not repeated here. The clauses of the SRS that depend on one cite its identifier (D-01, D-03 to D-06, D-08, D-09).

## 10. Traceability and acceptance
- Every business rule carries evidence identifiers; the SRS turns each rule into one or more verifiable requirements, and the QAP links every test case to the requirements it verifies.
- This document is accepted when the rule list has been reviewed against the product documentation and the evidence, and the open items of the defect register (D-04, D-05, D-08) are either resolved or accepted as unverified.

## 11. Glossary
| Term | Meaning |
|---|---|
| Bucket | A column of a Kanban view that holds tasks. |
| Default bucket / done bucket | The bucket receiving new tasks / the bucket whose tasks are done. |
| WIP limit | Maximum number of tasks a bucket may hold. |
| Link share | A shareable URL granting access at a given level, optionally password-protected. |
| Saved filter | A stored task query shown as a pseudo project. |
| Inbox | The default project created for every user. |
| Instance administrator | An operator account with access to all projects. |

## 12. References
- Vikunja documentation (vikunja.io/docs, vikunja.io/help) and the OpenAPI specifications served by the running instance.
- `docs/exploratory-testing/` (scenario report and findings) and `docs/requirements/error-code-catalog.md`.
- Source of Vikunja v2.8.0 at commit `6e788bf87cebe50e2b8d034b213fcf94ae5449ee`.
