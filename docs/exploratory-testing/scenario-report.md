# Exploratory testing: scenario report

Exploratory testing of Vikunja **v2.8.0**, in the browser and through its API, to understand its behaviour before writing the requirements. Each scenario states what was expected from the documentation and what was observed. The numbered findings are in `findings.md`; defects are only in `../defects/DEFECT-REGISTER.md`.

Accounts: two users, **A** and **B**. Result: **OK** (matches the documentation or the expectation), **DIFF** (differs from the documentation).

---

## Group 1 - Isolation and access
| # | Scenario | Expected | Observed | Result |
|---|---|---|---|---|
| 1.1 | A creates project "A-private" and a task in it. B opens the project list. | B does not see "A-private". | B's project list has Inbox, B project and 'My Open Tasks'; A's project is absent (API and UI). | OK |
| 1.2 | B requests A's project directly (by id, in the UI URL and through the API with B's token). | Refused (not found or forbidden); no data returned. | API v1 and v2: **403** 'You don't have the permission to see this'. | OK |
| 1.3 | B requests A's task by id through the API. | Refused. | v1 and v2 task read: **403**. Listing tasks of A's project: **403** code 7003 'This user does not have access to the project.' | OK |
| 1.4 | B tries to update and delete A's task by id through the API. | Refused; task unchanged. | Update (v1 POST, v2 PUT) and delete (v1 DELETE) by B: **403** 'Forbidden'. A re-reads the task: unchanged, still exists. | OK |
| 1.5 | B searches for A's task title. | Not returned. | B search returns 0 results; control search by A returns 1. | OK |
| 1.6 | Request with no token, and with a malformed token. | 401; no data. | No token and malformed token: **401** code 11 'missing, malformed, expired or otherwise invalid token provided'. | OK |

## Group 2 - Sharing and permission levels
| # | Scenario | Expected | Observed | Result |
|---|---|---|---|---|
| 2.1 | A shares "A-private" with B, **read only**. B opens it, then tries to create/edit/delete a task. | B can view; every change is refused. | Share created (201). B(read): GET project and tasks 200; create, edit, delete task all **403**. | OK |
| 2.2 | A changes B's level to **read and write**. B edits and creates a task, tries to delete the project and to change sharing. | Task changes allowed; project delete and sharing refused. | Raise to read+write (200). B: create task 201, edit A's task 200, delete task 200; **delete project 403**; create/list link shares **403**. | OK |
| 2.3 | A changes B's level to **admin**. B adds a share for someone else. | Allowed (admin manages sharing). | Raise to admin (200). B: create link share 201, list link shares 200. **B(admin) can delete the project (200)**: admin share is near owner-level (see notes). | OK (finding) |
| 2.4 | A removes B's share. B reloads and requests the project by id. | Access gone immediately. | Share removed (200). B immediately gets **403** on project and on task list (code 7003). | OK |
| 2.5 | Create a **team** (A owner), add B, share the project with the team at read level. B opens it. | B has read access through the team. | Team created (201), B added (201), team share read (201). B reads project 200; create task **403**. | OK |
| 2.6 | Team admin flag: make B team admin, check whether B gets project rights. | Team admin manages members only, no project rights. | B made team admin (flag true). With project level read, B still gets **403** on create task and on create link share. | OK |
| 2.7 | Create a **link share** (read), open the link in a private window without login. | Project readable without account, read only. | Link share created (201). Auth without login 200 returns a link token. Token: GET project/tasks 200; create task and delete project **403**. | OK |
| 2.8 | Try to edit the link share (name, level, password). | Not editable; delete and recreate. | Edit link share by POST or PUT: **405 Method Not Allowed** (only create, list, get, delete exist). | OK |
| 2.9 | Delete the link share, reload the link. | Access revoked immediately. | Delete share (200). Old link token now **400** code 13003 'link share token is invalid'; re-auth with the hash **404** code 3006. | OK |
| 2.10 | Link share with a password: open with wrong then right password. | Wrong refused, right accepted. | Without password **412** code 13001; wrong password **403** code 13002; right password 200. | OK (codes recorded) |
| 2.11 | Who can list link shares (read-level user vs admin)? | Only admin. | Link-share list: **403** for read, read+write and team-read users; **200** for admin and for the owner. | OK |

## Group 3 - Assignees and relations
| # | Scenario | Expected | Observed | Result |
|---|---|---|---|---|
| 3.1 | Assign B to a task in a project B has **no** access to. | Refused. | Assign B without project access: **403** code 7003 'This user does not have access to the project.' | OK |
| 3.2 | Share the project with B, then assign B. | Allowed. | After sharing, assign B: 201, task shows B. Same user twice: **400** code 4021. Unknown user id: **404** code 1005. | OK |
| 3.3 | Remove B's share while B is assigned. | Observe what happens to the assignment (record). | Removing B's share (200) **also removes B from the task's assignees** (no longer assigned); B reads the task: 403. | OK (cascade recorded) |
| 3.4 | Create relation "subtask" from task X to task Y. View Y. | Y shows "parent task" X automatically. | All 11 relation kinds create 201 and the opposite appears on the other task (subtask/parenttask, related/related, duplicateof/duplicates, blocking/blocked, precedes/follows, copiedfrom/copiedto). Duplicate relation: **409** code 4008. Invalid kind: **400** code 4007. Delete a relation: 200, removed from both tasks. | OK |
| 3.5 | Repeat for blocking/blocked by, precedes/follows, duplicate of/duplicates, related. | Opposite created automatically each time. | Covered by 3.4 (all pairs checked). | OK |
| 3.6 | Create a cycle (X parent of Y, Y parent of X). | Docs silent: record whether refused. | Cycles are **refused**: 2-cycle and 3-cycle **409** code 4023 'would create a cycle'. Chain X>Y>Z allowed (201). Task related to itself: **400** code 4010. | OK (rule recorded) |
| 3.7 | Relate tasks from two different projects. | Docs silent: record behaviour. | Own tasks in different projects: **allowed (201)**. Relating to another user's private task: **403** (and no relation appears on B's task). B relating to A's task: **403**. | OK (rule recorded) |
| 3.8 | Delete one task of a relation. | Record effect on the other task. | Deleting one task (200) removes the relation from the remaining task (it shows none). | OK (cascade recorded) |

## Group 4 - Kanban buckets and done state
| # | Scenario | Expected | Observed | Result |
|---|---|---|---|---|
| 4.1 | Open the Kanban view of a new project; note default buckets and which is default and which is done. | Record names and flags. | New project: view 'Kanban' (mode manual) with buckets **To-Do, Doing, Done** (limit 0). Default bucket = To-Do, done bucket = Done. | OK |
| 4.2 | Create a task without choosing a bucket. | Lands in the default bucket. | Task created without a bucket (201) lands in the default bucket (To-Do). | OK |
| 4.3 | Delete a bucket that contains tasks. | Tasks move to the default bucket. | Task created directly in a custom bucket (201). Deleting that bucket (200) moves the task to the default bucket. | OK |
| 4.4 | Delete buckets until one remains, then delete the last. | Last bucket cannot be deleted. | Deleting To-Do (the default) and Doing is **allowed (200)**; deleting the last bucket is refused: **412** code 10003 'You cannot remove the last bucket on this project view.' After deleting the default, the view's `default_bucket_id` becomes 0. | OK (details recorded) |
| 4.5 | Drag a task into the done bucket. | Task marked done. | Moving a task into the done bucket (200) sets `done = true`. | OK |
| 4.6 | Mark a task done from the task page (not the Kanban). | Task moves to the done bucket. | Marking done through the task API (200) moves the task into the done bucket. | OK |
| 4.7 | Un-mark done on a task in the done bucket. | Task moves to the default bucket. | Un-marking done (200) moves it back to the default bucket. Dragging a task out of the done bucket sets `done = false`. | OK |
| 4.8 | Set a WIP limit of 2, fill the bucket, then add a 3rd task by UI drag, UI "Add a task", and **API**. | UI refuses; **record whether the API refuses** (docs silent). | **The API enforces the WIP limit**: with limit 2, moving a 3rd task in and creating a 4th task directly in the bucket are both refused: **412** code 10004. Negative limit: 412 code 2002. Lowering the limit below the current count is **accepted (200)**. | OK (finding) |

## Group 5 - Task fields, repeats, duplicate, trash
| # | Scenario | Expected | Observed | Result |
|---|---|---|---|---|
| 5.1 | Priority values -1, 0, 5, 6 (API). | 0-5 accepted; others refused or clamped (record). | **No server-side range check**: priority -1, 0, 5, 6 and 100 are all accepted (201) and stored as sent. The spec itself says priority 'can be anything you want'. The 0-5 range exists only in the UI and the CSV importer. | DIFF (see notes) |
| 5.2 | Progress values -1, 0, 100, 101 (API). | 0-100 accepted; others refused or clamped (record). | **No server-side range check**: percent_done -1, 0, 0.5, 1, 1.5, 50, 100 are all accepted and stored as sent. The value is a fraction (0.5 = 50%) in the UI, but the API takes any number. | DIFF (see notes) |
| 5.3 | Empty title, 1-char title, very long title (API). | Record limits and error format. | Empty title: **400** code 4001. Titles of 1, 250, 251 and 1000 characters are all accepted (no length cap observed). | OK (limits recorded) |
| 5.4 | Repeating task (every 1 day), mark done. | Dates move forward, no new task created. | Repeating task (+1 day) marked done: 200; due date moves forward one day (2027-01-10 to 2027-01-11); the task is reopened (done = false); **no new task** is created. | OK |
| 5.5 | Repeat mode "from completion date" and "monthly" on Jan 31. | Dates computed as documented; Feb clamps to last day. | Monthly: Jan 31 to **Feb 28** (clamped), then Feb 28 to **Mar 28** (the original day 31 is lost). From-current-date (mode 2): due date becomes today + 1 day. `repeat_mode=3` is **accepted (200)** although the enum is 0-2. | OK (observations recorded) |
| 5.6 | Duplicate a task that has comment, relation, label, assignee, reminder. | Copies fields, labels, assignee, reminders; **not** comment or relations; adds "copied from". | Duplicate (201) copies title, description, priority, percent_done, due date, labels, **assignees**, reminders; **not** comments; adds a `copiedfrom` relation to the original; the 'related' relation is **not** copied. The copy keeps the original title (no 'copy' suffix). | OK |
| 5.7 | Delete a task, open the trash, restore. Repeat for a project. | Restorable within 30 days. | Delete (v1 200, v2 204) puts the task in the trash: reading it gives **404** code 4040 'This task is in the trash'; it appears in `GET /api/v2/tasks/deleted`; `POST /api/v2/tasks/{id}/restore` brings it back. Permanent delete (v2, 204) makes restore impossible (**404** code 4002). | OK |
| 5.8 | Delete a project that has tasks and sub-projects; restore it. | Record cascade and restore result. | Deleting a parent project (200): the **child and its tasks become unreadable** (404 code 3018 'This project is in the trash. Restore it first.'); only the parent is listed in the trash. Restoring the parent brings the child and all tasks back (200). | OK (cascade recorded) |
| 5.9 | Request a task list with `per_page` 1000. | Capped at 50 (`/info` max_items_per_page). | `per_page=1000` returns **50** items; page 2 returns the remaining 5; headers report 2 total pages and 50 results on page 1. | OK |

## Group 6 - Projects and nesting
| # | Scenario | Expected | Observed | Result |
|---|---|---|---|---|
| 6.1 | Create a child project under a parent. | Record rules. | Child created under a parent (201) and reports `parent_project_id`; grandchildren work. Nesting reached **12 levels** without error (no depth limit found up to 12). | OK |
| 6.2 | Share the parent with B; can B see the child? Share only the child; can B see the parent? | Record inheritance rules (compare with docs). | **Sharing a parent exposes all descendants**: B (read) reads parent, child, grandchild and a task in the child (200). **Sharing only a child does not expose the parent** (403); B sees the child and grandchild in his list but not the parent. | OK (rule recorded) |
| 6.3 | Archive a parent; check children and tasks. | Record. | Archiving a parent (200) **archives its children and grandchildren too** (`is_archived = true`). In an archived tree creating, editing and deleting tasks are refused (**412**). Archived projects are hidden from the default list. Unarchiving restores write access. | OK (rule recorded) |
| 6.4 | Move a child to another parent; create a cycle (parent under its own child). | Record whether refused. | Move to top level and back: 200 (descendants follow). **Cycle: 412** code 3011; **self as parent: 412** code 3010; non-existing parent **404** code 3001; moving under, or creating under, another user's private project **403**. | OK |
| 6.5 | Duplicate a project. | Record what is copied. | Duplicate (201) creates `<name> - duplicate` with the project's tasks and 4 views, shares are **not** copied (403 for B). **Sub-projects (and their tasks) are NOT copied** although the help page says they are. Duplicating a child with a target parent works (201). | DIFF vs docs (defect candidate) |

## Group 7 - CSV import and data export
| # | Scenario | Expected | Observed | Result |
|---|---|---|---|---|
| 7.1 | Import a CSV with only a `title` column (3 rows). | 3 tasks in project "Imported from CSV". | Detect (200) suggests the mapping Title -> title. Preview returns 3 rows. Migrate answers **200 'Migration was started successfully.'** and runs **asynchronously**; 3 tasks end up in a project 'Imported from CSV'. A second upload **while one runs: 412** code 14005. A later second import is accepted and creates **another project with the same name** (2 projects 'Imported from CSV'). | OK (async behaviour recorded) |
| 7.2 | Import with title, description, due, priority (0-5 and low/medium/high/urgent), labels, done. | Mapped as documented. | All columns map. Priority words low/medium/high/urgent become **2/3/4/5**; numeric 0-5 kept; **9 is clamped to 5**; unparsable ('abc') becomes 0. Done words true/yes/1/done/completed give done = true; false/no/maybe give done = false. Labels split on comma; due date and description kept. | OK |
| 7.3 | Import a CSV with no title mapping and with an empty title cell. | Refused or skipped (record). | Empty file: **400** code 14012. Binary file: detect answers 200 (accepted). **No title mapping: accepted (200) and creates 'Untitled Task'** (docs say title is the only required mapping). Rows with an empty or blank title become **'Untitled Task'** (not skipped). Missing config **400** 'No configuration provided'; invalid config **400** code 14016. Formula/script-like content: inconclusive (the comma and pipe in the payload confused the parser); to redo with a properly quoted file. | DIFF vs docs (D-03) |
| 7.4 | Delimiters comma, semicolon, tab, pipe; two date formats. | Auto-detected / adjustable. | Delimiters semicolon, tab and pipe are auto-detected and import correctly. Auto-detected date formats: 02/01/2006, 02.01.2006 and 01/02/2006 for the three samples; with an explicit format all three give due date 2027-12-25. | OK |
| 7.5 | Export data (ZIP), import it back as a new user. | Projects and tasks restored. | Export: wrong password **403** code 1011; right password 200 ('We will send you an email when it's ready'), yet the export is available immediately (status id, size, **expires after 7 days**); download works (200), wrong password 403. ZIP contains `data.json`, `filters.json`, `VERSION`; no 'password' or 'token' strings. **Re-import: POST (as the v1 spec says) gives 405; PUT works** (200). The new user ends up with duplicate default objects (2 'Inbox', 2 'My Open Tasks'). | OK (mismatches recorded) |

## Group 8 - Authentication and limits
| # | Scenario | Expected | Observed | Result |
|---|---|---|---|---|
| 8.1 | Wrong password; unknown user. | Same generic error; no user enumeration. | Wrong password and unknown user both answer **403** code 1011 'Wrong username or password.' (identical, so no user enumeration). Missing password or empty body: **400** code 1004. | OK |
| 8.2 | 11 logins in one minute from one IP. | Throttled (documented 10/min limit). | The per-IP limit answers **429** after 10 rapid login attempts (later confirmed: the 11th is the first refused) (headers `X-Ratelimit-Limit: 10`, `X-Ratelimit-Remaining`, `X-Ratelimit-Reset`, **`Retry-After` ~53 s**). **Separately, repeated failed logins for one account lock that account**: status 3, login answers **412** code 1040 'This account is locked due to too many failed login attempts. You can reset your password to unlock it.' The lock outlives the 429 window. | OK (lockout found) |
| 8.3 | Create an API token (Settings > API tokens) with limited scope; use it. | Works only for allowed routes. | Token limited to `tasks: read_all` (201, value shown only at creation, prefix `tk_`, 43 chars): reading tasks 200; listing projects, creating a task and listing tokens answer **401** code 11 (not 403). The list of tokens never exposes the token value again. | OK (401 vs 403 noted) |
| 8.4 | Use an expired or revoked token. | 401. | Revoked token: 401. Token with a 4-second expiry: 200 before, **401 after**. Unknown permission group: 400 code 14002. Missing expiry date: 412. **A token created with an expiry date in the past is accepted (201).** | OK (D-06) |
| 8.5 | API v1 versus v2: same task created through both. | Record differences in status codes, error bodies, validation (412 vs 422). | Same operations on both versions: empty task title **400** (v1, code 4001) vs **422** (v2); empty project title **412** (v1, code 2002) vs **422** (v2); not found: both 404 with code 4002/3001 (v2 adds title, detail, status); delete: **200** with message (v1) vs **204** empty (v2); list: bare **array** (v1) vs envelope `{items, page, per_page, total, total_pages}` (v2); no token: both 401 code 11. | OK (differences recorded) |

---

## Group 1 notes (observations worth turning into requirements)
- Foreign resources answer **403 Forbidden**, not 404. The existence of an id can therefore be probed (ids are small sequential integers: projects 1-4, tasks 1-2). Not a leak of content; record as an observation, not a defect, unless the requirement says otherwise.
- API v1 and v2 differ in error shape: v1 `{code, message}`, v2 RFC 9457 `{title, detail, status}`. Both use 403 for permission and 401 for authentication (code 11).
- Every new user gets an **Inbox** project and a default saved filter **My Open Tasks** (negative project id, e.g. -2 for A).

## Group 2 notes
- **Finding (design question): an admin-level share can delete the project** (HTTP 200). The docs say admin "can do anything like read and write, but can additionally manage sharing", so this matches the docs, but ownership-only deletion might be expected. Recorded as a business rule (BR-03): an admin share equals owner rights.
- Create calls answer **201**; permission updates answer 200 but the body shows `id: 0` for the share (minor quirk).
- Read-level users can list the project's shared users (200) while they cannot list link shares (403).
- Error codes worth asserting in tests: 7003 (no project access), 13001 (link password required, HTTP 412), 13002 (wrong password, 403), 13003 (invalid link token, 400), 3006 (share does not exist, 404), 1 (not allowed, 403).
- Immediate revocation holds for user shares and link shares.

## Group 3 notes
- Rules established by observation (candidates for the SRS): assignment requires project access; revoking a user's access removes their assignments; relations are symmetric (the opposite is created automatically, and deleting one side or the task removes both); relation cycles and self-relations are refused; relations across projects are allowed when the caller can access both tasks; relating to a task the caller cannot access is refused with 403.
- Error codes worth asserting: 7003 (no project access), 4021 (already assigned), 1005 (user does not exist), 4008 (relation exists, 409), 4007 (invalid relation kind, 400), 4023 (cycle, 409), 4010 (self relation, 400).

## Group 4 notes
- **Resolved open question: the WIP limit is enforced by the API, not only by the UI** (HTTP 412, code 10004, for both moving and creating). The documentation only describes the UI behaviour.
- Test-design lesson: the bucket list endpoint (`GET .../views/{view}/buckets`) does **not** embed tasks, and its `count` stays 0; bucket contents come from `GET .../views/{view}/tasks`, which returns the buckets with their tasks for a Kanban view. Tests must read bucket contents from the latter.
- Observation: lowering a bucket's limit below its current task count is accepted, leaving an over-limit bucket. Not covered by the documentation; candidate low-severity question.
- Observation: deleting the default bucket is allowed and unsets `default_bucket_id`; the docs say the first bucket is then used. Follow-up scenario 4.9 (not yet run): where does a new task land after the default bucket was deleted?
- Error codes worth asserting: 10003 (last bucket, 412), 10004 (bucket limit exceeded, 412), 2002 (invalid data, 412).

## Group 5 notes
- **Finding (important for test design): v1 `POST /tasks/{id}` is a full replace, not a partial update.** Sending only a title reset description, priority, percent_done, due date, hex color, assignees and reminders (labels survived because they use their own endpoint). **v2 `PATCH /tasks/{id}` is a true partial update** (nothing else changed). Tests must either send the complete body on v1 or use v2 PATCH. A client that treats v1 POST as a patch loses data silently; candidate low-severity defect/documentation gap.
- **The API does not enforce priority 0 to 5 or progress 0 to 100:** out-of-range values are accepted and stored. The ranges are conventions of the interface and the importer. Only the **page-size cap of 50** is enforced by the server.
- **Finding: documentation inconsistency in the API spec.** The `repeat_mode` description says "3 = repeats from the current date" but the enum is 0 (default), 1 (monthly), 2 (from current date). Value 3 is accepted by the server anyway (200).
- Observation: monthly repeat loses the original day after clamping (Jan 31 to Feb 28 to Mar 28).
- Observation: there is no length limit on titles up to 1000 characters.
- Duplicate semantics confirmed: copies fields, labels, assignees and reminders; drops comments and relations; adds `copiedfrom`.
- Trash semantics: soft delete with immediate 404 'in the trash'; restore through v2 only; deleting a project hides its sub-projects and tasks until the parent is restored.
- Error codes worth asserting: 4001 (title required, 400), 4040 (task in trash, 404), 4002 (task does not exist, 404), 3018 (project in trash, 404).

## Group 6 notes
- **Rule observed (inheritance):** access flows **downward**: a share on a parent gives access to every descendant; a share on a child gives no access to the ancestors. (This is the Vikunja rule; do not confuse it with rules of other products.)
- **Rule observed (archive):** archiving cascades to descendants and makes the whole tree read-only (412 on task create, edit, delete).
- Recorded in the defect register as D-01.
- Recorded in the defect register as D-02.
- Error codes worth asserting: 3010 (self parent, 412), 3011 (cyclic parent, 412), 3001 (project does not exist, 404), 3013 (default project cannot be archived, 412), 3018 (project in trash, 404).
- Verdict: nesting, move, cycle protection, archive cascade and permission inheritance behave consistently; D-01 recorded; the Inbox behaviour later proved intended (D-02 withdrawn).

## Group 7 notes
- **Test-design lessons:** (1) imports are asynchronous, so tests must poll `GET /migration/csv/status` until `finished_at` of a **new** run is set (compare `id`/`started_at` with the previous run); (2) every import creates a **new** project named 'Imported from CSV'; (3) auth calls are limited to 10/min per IP, so fixtures must share users and tokens.
- Recorded in the defect register as D-03.
- Recorded in the defect register as D-04.
- Recorded in the defect register as D-05.
- Observation: the export request promises an email, but with no mail configured the export is created and downloadable immediately; it expires after 7 days.
- Observation: the importer clamps priority to 0-5 and maps priority words, while the task API accepts any integer (see group 5). The 0-5 convention is enforced only by the importer.
- Error codes worth asserting: 14005 (migration already running, 412), 14012 (empty file, 400), 14016 (invalid config, 400), 1011 (wrong password, 403).

## Group 8 notes
- **Session model:** the login JWT lives **600 s** (claims: `exp, iat, id, is_admin, jti, sid, type, username`) and login sets an **HttpOnly, SameSite `vikunja_refresh_token` cookie**; `POST /user/token/refresh` without that cookie answers 401 code 16005. The config key `jwtttl` (3 days) from the docs does not describe the default session behaviour of this version. Each login creates a **session** so tests that log in often leave many sessions behind.
- **Two independent brute-force protections:** (1) per-IP request limit on login/register/reset: 10 attempts per minute are allowed and the 11th answers 429 with `Retry-After`; (2) per-account lock after repeated failed logins (user status 0 to 3, login 412 code 1040), cleared only by a password reset (email) or by an administrator. Hammering the login endpoint with wrong passwords therefore **locks the targeted test account**. This happened to a shared account during the exploration; it was restored by setting `users.status` back to 0 in the local database (local throwaway instance).
- **Test-design consequences:** log in once per user and reuse the token (refresh before 600 s); never run failed-login tests against the shared accounts A and B, use disposable users; space authentication calls below 10 per minute per IP; tests that check lockout must use a dedicated user.
- Recorded in the defect register as D-06.
- Observation: tokens used outside their granted scope get **401** with the generic code 11 instead of 403, so a client cannot tell 'invalid token' from 'insufficient scope'.
- Observation: registration validation failures (1-character password, invalid email, duplicate username) all answer the same **412 code 2002 'Invalid Data'** with no field detail, in v1; v2 also returns only 'validation failed' (422). Poor diagnosability; no enumeration of existing usernames.
- Observation: `/api/v1/info`, `/api/v2/openapi.json` and `/api/v2/docs` are public (the instance version v2.8.0 is disclosed).
- Error codes worth asserting: 1011 (wrong credentials, 403), 1004 (missing credentials, 400), 1040 (account locked, 412), 2002 (invalid data, 412), 11 (invalid/expired/out-of-scope token, 401), 14002 (invalid token permission group, 400), 16005 (no refresh token, 401).
- Verdict: authentication behaves safely (no enumeration, scoped tokens enforced, revoke and expiry effective, two layers of brute-force protection).
