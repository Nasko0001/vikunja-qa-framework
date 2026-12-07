# Exploratory testing: findings

Exploratory testing of Vikunja **v2.8.0**, in the browser and through its API, to understand its behaviour before writing the requirements. Each finding (`F-nn`) is an observation; the requirements built on them are in `../requirements/`, and the scenarios are in `scenario-report.md`.

## 1. Scope and method
- **System under test:** Vikunja v2.8.0 (image `vikunja/vikunja:2.8.0`, source commit `6e788bf87cebe50e2b8d034b213fcf94ae5449ee`), PostgreSQL 18, local Docker stack.
- **Method:** the product documentation was read first; each scenario then compares the observed behaviour with the documentation (OK or DIFF), or records it when the documentation is silent.
- **Accounts:** two permanent users, A and B, plus disposable users for some scenarios.

## 2. Findings by area

### 2.1 Isolation between users (group 1)
- F-01 A user cannot list, read, update, delete or search another user's projects and tasks. Foreign resources answer **403** (v1 and v2); no token or a malformed token answers **401** (code 11).
- F-02 Foreign ids can be probed: the answer is 403 (exists, not yours) rather than 404; ids are small sequential integers.
- F-03 Every user gets an **Inbox** project and a default saved filter **My Open Tasks** (negative project id).

### 2.2 Sharing and permission levels (group 2)
- F-04 Three share kinds (user, team, link) use levels **read (0), read+write (1), admin (2)**.
- F-05 Read: can view; create, edit, delete task refused (403). Read+write: can create, edit, delete tasks; cannot delete the project nor manage link shares (403). Admin: can manage link shares.
- F-06 **An admin-level share can delete the project** (200): admin is near owner-level.
- F-07 Revoking a user or link share takes effect immediately (403 / old link token 400 code 13003).
- F-08 A team share gives members the team's level; the **team admin flag** manages members only and gives no project rights.
- F-09 Link shares cannot be edited (POST and PUT answer 405); only create, list, get, delete. Listing link shares is allowed for admin and owner only (403 otherwise). A password-protected link answers 412 (none), 403 (wrong), 200 (right).

### 2.3 Assignees and relations (group 3)
- F-10 Assigning requires project access (403, code 7003); duplicate assignment 400 (4021); unknown user 404 (1005).
- F-11 **Revoking a user's project access removes their assignments.**
- F-12 All **11 relation kinds** create their opposite automatically (subtask/parenttask, related/related, duplicateof/duplicates, blocking/blocked, precedes/follows, copiedfrom/copiedto); deleting a relation or one task removes it on both sides.
- F-13 Relation **cycles are refused** (409, 4023), self-relation refused (400, 4010), duplicate relation 409 (4008), invalid kind 400 (4007).
- F-14 Relations across projects are allowed for tasks the caller can access; relating to a task the caller cannot access is refused (403) in both directions.

### 2.4 Kanban (group 4)
- F-15 New project: view `Kanban` (manual mode) with buckets To-Do, Doing, Done; To-Do is the default bucket, Done is the done bucket.
- F-16 New tasks land in the default bucket; deleting a bucket moves its tasks to the default bucket.
- F-17 The last bucket cannot be deleted (412, 10003); deleting the default bucket is allowed and sets `default_bucket_id` to 0.
- F-18 Done bucket and done flag stay in sync in both directions (moving into Done sets done; marking done moves into Done; un-marking moves to the default bucket; dragging out clears done).
- F-19 **The API enforces the WIP limit** (412, 10004) for moving and for creating directly in a full bucket; negative limit refused (412, 2002); lowering a limit below the current count is accepted.
- F-20 The bucket list endpoint does not embed tasks and `count` stays 0; contents come from `GET /projects/{id}/views/{view}/tasks`.

### 2.5 Tasks, repeats, duplicate, trash (group 5)
- F-21 **No server-side range check** on priority (accepted -1..100) or percent_done (accepted -1..100, stored as sent); titles up to 1000 characters accepted; empty title 400 (4001). Only the **page size (50)** is enforced.
- F-22 **v1 `POST /tasks/{id}` is a full replace**: omitted fields (description, priority, percent_done, due date, color, assignees, reminders) are reset; labels survive (own endpoint). **v2 `PATCH` is a true partial update.**
- F-23 Repeating task marked done: dates move forward, task reopened, **no new task**. Monthly: Jan 31 to Feb 28 (clamped) then Feb 28 to Mar 28 (original day lost). From-current-date (mode 2): due date = today + interval. Mode value 3 is accepted although the enum is 0-2.
- F-24 Duplicate copies fields, labels, assignees, reminders; not comments or relations; adds a `copiedfrom` relation; title unchanged.
- F-25 Delete is a soft delete: task answers 404 code 4040 'in the trash', listed in `GET /api/v2/tasks/deleted`, restorable through v2 (`POST .../restore`); permanent delete exists (v2).
- F-26 Deleting a parent project hides its descendants and tasks (404, 3018); only the parent is listed in the trash; restoring the parent restores everything.
- F-27 `per_page=1000` returns 50 items; page 2 returns the rest.

### 2.6 Nested projects: inheritance, archive, move, duplicate (group 6)
- F-28 Nesting reached 12 levels without error.
- F-29 **Access flows downward**: a share on a parent exposes all descendants; a share on a child does not expose the parent (403), the child still appears in the list.
- F-30 **Archiving cascades**: descendants become archived; task create, edit, delete are refused (412) in the whole tree; archived projects are hidden from the default list.
- F-31 Moving a project (also to top level) works; cycles refused (412, 3011), self-parent refused (412, 3010), non-existing parent 404, parent owned by another user 403.
- F-32 Duplicate creates `<name> - duplicate` with tasks and views, does not copy shares, and **does not copy sub-projects**.
- F-33 The default **Inbox cannot be archived** (412, 3013) but **can be deleted** (200); afterwards `default_project_id` is 0. Rename allowed.

### 2.7 CSV import and data export (group 7)
- F-34 CSV flow: `detect` (auto delimiter, quote char, date format, suggested mapping), `preview` (first rows), `migrate`. Multipart upload with `import` file and `config` JSON (`delimiter`, `quote_char`, `date_format`, `mapping`).
- F-35 **Import is asynchronous**: `migrate` answers 200 'started'; completion is visible through `GET /migration/csv/status`. A second upload while running answers 412 (14005). Each import creates a **new project 'Imported from CSV'**.
- F-36 Priority words low/medium/high/urgent map to 2/3/4/5; numbers clamp to 0-5; unparsable becomes 0. Done words true/yes/1/done/completed give done; false/no/other give not done. Delimiters ; tab | auto-detected; date formats dd/mm/yyyy, dd.mm.yyyy, mm/dd/yyyy handled.
- F-37 **The importer does not enforce a title mapping**; empty or blank titles become 'Untitled Task'. Empty file 400 (14012); invalid config 400 (14016); missing config 400.
- F-38 Export: password confirmation required (403 wrong); available immediately although the message promises an email; expires after 7 days; ZIP with `data.json`, `filters.json`, `VERSION`; contains no password or token strings.
- F-39 Re-import of an export works with **PUT** (POST answers 405 although the v1 spec says POST); the importing user ends up with a second Inbox and a second 'My Open Tasks'.

### 2.8 Authentication and limits (group 8)
- F-40 Wrong password and unknown user are indistinguishable (403, 1011). Missing credentials 400 (1004).
- F-41 **Two brute-force protections:** per-IP limit on login/register (10 attempts per minute are allowed and the 11th answers 429 with `Retry-After` and `X-Ratelimit-*` headers; first recorded as the 10th, corrected by later testing) and a **per-account lock** after repeated failed logins (user `status` 3, login 412 code 1040, cleared by password reset).
- F-42 Session JWT lives **600 s** (claims `exp, iat, id, is_admin, jti, sid, type, username`) with an HttpOnly, SameSite refresh cookie; refresh without the cookie 401 (16005). Each login creates a session.
- F-43 API tokens (`tk_` prefix, 43 characters) are scoped per route group (25 groups); value shown once; out-of-scope use answers **401** (code 11); revoked and expired tokens are rejected; unknown permission group 400 (14002).
- F-44 **A token can be created with an expiry date in the past** (201); missing expiry 412.
- F-45 Registration validation failures (short password, bad email, duplicate username) all answer 412 code 2002 'Invalid Data' without field detail.
- F-46 v1 vs v2: empty title 400 vs 422; project empty title 412 vs 422; delete 200+message vs 204; list array vs `{items,page,per_page,total,total_pages}`; v2 errors follow RFC 9457 (`title, detail, status`) plus the Vikunja `code`, except authentication errors and unknown paths, found later (D-07).
- F-47 `/api/v1/info`, `/api/v2/openapi.json`, `/api/v2/docs` are public (version disclosed).

### 2.9 Added after reading the public source
- F-48 Access inheritance: **the nearest grant wins**, and an inherited admin grant cannot be lowered (parent write with child read gives read on the child; parent read with child write gives write; parent admin with child read stays admin). Confirmed on the running application.
- F-49 The relation cycle check applies only to subtask and parent relations; mutual blocking, precedes and duplicate-of relations are accepted (201). Confirmed on the running application.
- F-50 Instance administrators bypass project permissions on every project. Source only: not exercised (no administrator account).
- F-51 Losing access to a project removes the user's task assignments, subscriptions and the webhooks they created in that project and its descendants. Assignments confirmed (F-11); subscriptions and webhooks from the source only.
- F-52 Project duplicate accepts `duplicate_shares` (default false) to copy user, team and link shares; link shares get a new hash. Source only.

## 3. Documentation versus behaviour
| # | Documentation says | Observed | Item |
|---|---|---|---|
| 1 | Duplicate copies "tasks, views, sub-projects, and settings" (help page) | Sub-projects are not copied | F-32 |
| 2 | CSV: "Title is the only required mapping" (help page) | A file without title mapping is accepted; 'Untitled Task' created | F-37 |
| 3 | `POST /migration/vikunja-file/migrate` (v1 spec) | Server answers 405; `PUT` works | F-39 |
| 4 | `repeat_mode` "3 = from current date" (spec text) | Enum is 0-2; value 3 accepted | F-23 |
| 5 | Priority 0-5 and progress 0-100 (help pages, UI) | API accepts any value; only the importer clamps priority | F-21, F-36 |
| 6 | WIP limit described for the UI only | The API enforces it too (412) | F-19 |
| 7 | Export "we will send you an email when it's ready" | Ready immediately, no email needed | F-38 |
| 8 | `service.jwtttl` 3 days (config docs) | Session JWT is 600 s with refresh cookie | F-42 |
| 9 | Link share expiry "not mentioned" | Not tested beyond create, auth, delete; no expiry field used | open |

## 4. Design observations (not defects)
- Admin-level share can delete the project (F-06): recorded as the intended rule (BR-03).
- v1 task update is a full replace (F-22): data-loss risk for clients; v2 PATCH is safe.
- 403 instead of 404 for foreign ids (F-02); 401 instead of 403 for out-of-scope tokens (F-43).
- Lowering a bucket limit below its content is accepted (F-19).
- Monthly repeat drifts after clamping (F-23).
- Registration errors give no field detail (F-45).

## 5. Constraints for the test framework
- **Authentication budget:** 10 logins or registrations per minute per IP (the 11th is refused); log in once per user and reuse the token (JWT 600 s, refresh before expiry).
- **Never run failed-login tests against shared accounts:** they lock the account (F-41). Use disposable users. (A shared account was locked once during exploration and reset in the local database.)
- **Imports are asynchronous:** poll `/migration/csv/status` until a new run (different `id`/`started_at`) has `finished_at`.
- **Bucket contents** come from the view tasks endpoint, not from the bucket list.
- **Updates:** use v2 PATCH or send complete bodies on v1.
- **Trash and restore** exist only in v2; v1 only deletes.
- **Error codes** (see `../requirements/error-code-catalog.md`) are stable enough to assert, together with the HTTP status.
- **Data hygiene:** registered users and sessions cannot be removed through the API; use unique, prefixed names and reset the stack (`down -v`) between campaigns.

## 6. Defects and documentation gaps
They are kept only in the defect register, `../defects/DEFECT-REGISTER.md`.

## 7. Not covered by this exploration
- Browser behaviour beyond the isolation checks (sharing screens, drag and drop): covered later by the end-to-end tests.
- Link share expiry, webhooks, CalDAV, TOTP, attachments, comments, reactions, time entries, bots, notifications.
- Where new tasks land after the default bucket is deleted.
- Formula or script-like titles in CSV files (to redo with a properly quoted file).
- Concurrency and performance (covered later by the performance tests).
