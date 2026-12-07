# Test design: Level 2 integration suite (TC-INT-*)

Version 1.0, draft for review. Seventeen cases for business rules that need several calls, several users or several states. Conventions (kinds of expectation, users, authentication budget, order, waiting, notation) are in [README.md](README.md). Expected values come from exploratory testing (`docs/exploratory-testing/scenario-report.md`, group and scenario numbers in brackets); a step with kind **to observe** is stated by the SRS but was never executed.

## Overview
| Id | Title | Prio | Requirements |
|---|---|---|---|
| TC-INT-ISO-01 | Isolation matrix | P1 | SRS-F-001.1, SRS-F-001.2, SRS-F-001.3, SRS-F-001.4, SRS-F-001.5, SRS-NF-001, SRS-NF-005 |
| TC-INT-SHR-01 | Permission matrix by level | P1 | SRS-F-002.1, SRS-F-002.2, SRS-F-002.3, SRS-F-002.4, SRS-F-002.5, SRS-F-002.7 |
| TC-INT-SHR-02 | Team share and team administrator | P2 | SRS-F-002.1, SRS-F-002.6, SRS-F-003.6 |
| TC-INT-SHR-03 | Link share | P2 | SRS-F-002.1, SRS-F-003.1, SRS-F-003.2, SRS-F-003.3, SRS-F-003.5 |
| TC-INT-SHR-04 | Revocation, assignment and cleanup | P1 | SRS-F-003.4, SRS-F-005.1, SRS-F-006.1, SRS-F-006.2, SRS-F-006.3 |
| TC-INT-INH-01 | Inheritance and nearest grant | P1 | SRS-F-004.1, SRS-F-004.2, SRS-F-004.3, SRS-F-004.4 |
| TC-INT-REL-01 | Eleven relation kinds | P2 | SRS-F-007.1, SRS-F-007.2 |
| TC-INT-REL-02 | Invalid and cross-user relations | P2 | SRS-F-007.3, SRS-F-007.4, SRS-F-007.5, SRS-F-007.6, SRS-F-001.6, SRS-F-008.4 |
| TC-INT-KAN-01 | Default structure and buckets | P2 | SRS-F-009.1, SRS-F-009.2, SRS-F-009.3, SRS-F-009.4, SRS-F-009.5, SRS-F-009.6 |
| TC-INT-KAN-02 | Done synchronisation | P2 | SRS-F-010.1, SRS-F-010.2, SRS-F-010.3, SRS-F-010.4 |
| TC-INT-KAN-03 | Work-in-progress limit | P2 | SRS-F-011.1, SRS-F-011.2, SRS-F-011.3, SRS-F-011.5 |
| TC-INT-TRH-01 | Trash and recovery | P1 | SRS-F-014.1, SRS-F-014.2, SRS-F-014.3, SRS-F-014.4, SRS-F-014.5, SRS-F-014.7 |
| TC-INT-CSV-01 | CSV import | P2 | SRS-F-016.1, SRS-F-016.2, SRS-F-016.3, SRS-F-016.4, SRS-F-016.5, SRS-F-016.6, SRS-F-016.7, SRS-F-016.8, SRS-F-016.9, SRS-F-016.10 |
| TC-INT-AUT-01 | Sessions and API tokens | P2 | SRS-F-018.2, SRS-F-018.3, SRS-F-018.4, SRS-F-018.5, SRS-F-018.6 |
| TC-INT-AUT-02 | Account lock | P1 | SRS-F-018.1, SRS-F-019.2, SRS-F-019.3, SRS-F-019.4, SRS-NF-003, SRS-NF-002 |
| TC-INT-AUT-03 | Per-IP rate limit | P1 | SRS-F-019.1, SRS-NF-002 |
| TC-INT-AUT-04 | Token with a past expiry date (known issue D-06) | P2 | SRS-F-018.7 |

The QAP baseline lists fewer clauses for some cases; this design adds the clauses that the same steps cover at no extra cost (marked "added" below) and proposes the QAP row set be updated.

---

## TC-INT-ISO-01 Isolation matrix
Priority P1. Requirements: SRS-F-001.1, SRS-F-001.2, SRS-F-001.3, SRS-F-001.4, SRS-F-001.5, SRS-NF-001, SRS-NF-005.
Preconditions: smoke and contract passed. Data: A owns project `P` with task `T` titled `[TEST] iso secret <random>`; B owns nothing shared with A. A relation between `T` and a second task, and a link share on `P`, exist for the matrix.
| # | Action (as B unless stated) | Expected | Kind |
|---|---|---|---|
| 1 | `GET /projects/{P}` and `GET v2 /projects/{P}` | 403 on both (`You don't have the permission to see this`), body without any project field | specified (1.2) |
| 2 | `GET /tasks/{T}` and `GET v2 /tasks/{T}` | 403 on both | specified (1.3) |
| 3 | `GET /projects/{P}/tasks` | 403 code 7003 | specified (1.3) |
| 4 | `GET /projects/{P}/views`, `GET /projects/{P}/views/{V}/buckets`, `GET /projects/{P}/shares`, `GET /projects/{P}/users`, `GET /projects/{P}/teams`, `GET /projects/{P}/views/{V}/tasks` | 403 on each: code 1 (views, buckets, shares), code 3004 (users, teams), code 7003 (view tasks) | specified (observed, group 11) |
| 5 | Read A's second task `T2`, which carries a relation to `T`: `GET /tasks/{T2}` | 403 code 0, no relation data in the body | specified (observed, group 11) |
| 6 | `GET /projects` and `GET v2 /projects` | list contains B's own projects and none of A's; ids of `P` absent | specified (1.1) |
| 7 | `GET /tasks?s=<unique title>` as B, then as A (control) | B: 0 results; A: 1 result | specified (1.5) |
| 8 | Update `T`: `POST /tasks/{T}` (v1) and `PUT v2 /tasks/{T}` with a new title | 403 on both | specified (1.4) |
| 9 | Delete `T`: `DELETE /tasks/{T}` | 403 | specified (1.4) |
| 10 | As A, re-read `T` and `P` | unchanged (title, done, project) and still present | specified (1.4), SRS-NF-005 |
| 11 | No token, malformed token (`Bearer xyz`), unknown API-style token (`tk_` + 40 zeros) on `GET /projects`, `GET /tasks/{T}`, `GET v2 /projects/{P}` | 401, body code 11 on every combination (9 calls) | specified (1.6) |
| 12 | For every refusal of steps 1 to 9, compare the body keys | only `code` and `message` (v1) or the standard problem fields (v2); no title, id or owner of the refused resource | specified, SRS-NF-001 |
Teardown: delete `P` as A.
Cost: about 30 calls, no sign-in.

## TC-INT-SHR-01 Permission matrix by level
Priority P1. Requirements: SRS-F-002.1, SRS-F-002.2, SRS-F-002.3, SRS-F-002.4, SRS-F-002.5, SRS-F-002.7.
Data: A owns project `P` with task `T`; a second project `Q` used for the admin deletion; B signed in.
Decision table (rows operation, columns B's level on `P`; the level is changed with `POST /projects/{P}/users/{B}` and takes effect before the next row, which also verifies SRS-F-002.7):
| Operation by B | no share | 0 read | 1 read and write | 2 admin | Owner A |
|---|---|---|---|---|---|
| `GET /projects/{P}`, `GET /projects/{P}/tasks` | 403 | 200 | 200 | 200 | 200 |
| `PUT /projects/{P}/tasks` (create task) | 403 | 403 | 201 | 201 | 201 |
| `POST /tasks/{T}` (edit) | 403 | 403 | 200 | 200 | 200 |
| `DELETE /tasks/{T2}` (own task created in the step) | 403 | 403 | 200 | 200 | 200 |
| `PUT /projects/{P}/shares` (create link share) | 403 | 403 | 403 | 201 | 201 |
| `DELETE /projects/{Q}` (separate scratch project shared at the same level) | 403 | 403 | 403 | 200 | 200 |
Sources: scenarios 2.1, 2.2, 2.3; the admin deletion of the project is the recorded business rule (admin share equals owner rights, BRD BR-03).
| # | Additional step | Expected | Kind |
|---|---|---|---|
| 1 | Run the table row by row, raising the level 0, 1, 2 with `POST /projects/{P}/users/{B}`; each change answers 200 and the very next request is evaluated at the new level | as the table | specified |
| 2 | Share creation matrix: create a user share, a team share and a link share on `P`, each at levels 0, 1 and 2 (9 creations; team created once) | 201 on each | specified (F-002.1) |
| 3 | Instance administrators open any project | not executed: the instance has no admin account for tests | source only (S part of F-002.5) |
Teardown: delete `P`, `Q`, the team; remove shares.

## TC-INT-SHR-02 Team share and team administrator
Priority P2. Requirements: SRS-F-002.1, SRS-F-002.6, SRS-F-003.6.
Data: A owns project `P` with task `T`; B has no direct share. Two teams owned by A: `Team1` (B is added **before** the share) and `Team2` (B is added **after** the share).
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | `PUT /teams {name}` for `Team1`; `PUT /teams/{Team1}/members {username: B}` | 201, 201 | specified (2.5) |
| 2 | `PUT /projects/{P}/teams {team_id: Team1, permission: 0}` | 201 | specified |
| 3 | B: `GET /projects/{P}`; `PUT /projects/{P}/tasks` | 200; 403 (read through the team) | specified (2.5) |
| 4 | Remove B from `Team1` and delete the team share; create `Team2`, share `P` with `Team2` at level 0 **first**, then add B to `Team2` | B had no access before the join (403), 200 on `GET /projects/{P}` after the join (future member); a create by B is still 403 at level 0 | specified (observed, group 11) |
| 5 | Raise the `Team2` share to level 1 with `POST /projects/{P}/teams/{Team2}` | B can now create a task (201) at once | specified (observed, group 11) |
| 6 | `POST /teams/{Team1}/members/{B}/admin` (B becomes team administrator) with the project share at level 0 | answer 200 | specified (2.6) |
| 7 | B as team administrator: `PUT /projects/{P}/tasks`; `PUT /projects/{P}/shares` | 403 on both (the flag gives no project rights) | specified (2.6) |
Teardown: delete shares, teams, project.

## TC-INT-SHR-03 Link share
Priority P2. Requirements: SRS-F-002.1, SRS-F-003.1, SRS-F-003.2, SRS-F-003.3, SRS-F-003.5.
Data: A owns `P` with task `T`; B is shared at levels 0, 1 and 2 in turn; a visitor without account uses `fetch` with no token.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | `PUT /projects/{P}/shares {permission: 0, name}` as A | 201, body carries the share `hash` | specified (2.7) |
| 2 | `POST /shares/{hash}/auth {}` with no token | 200 and a link token | specified |
| 3 | With the link token: `GET /projects/{P}`, `GET /projects/{P}/tasks`; then `PUT /projects/{P}/tasks`, `DELETE /projects/{P}` | 200, 200; 403, 403 | specified (2.7) |
| 4 | `GET /projects/{P}/shares` as B at level 0, 1 | 403 code 1 | specified (2.11) |
| 5 | The same as B at level 2, and as owner A | 200 | specified (2.11) |
| 6 | Edit the share: `POST /projects/{P}/shares/{id}` and `PUT /projects/{P}/shares/{id}` | 405 on both | specified (2.8) |
| 7 | Create a password share (`password` set); `POST /shares/{hash}/auth {}`; with a wrong password; with the right one | 412 code 13001; 403 code 13002; 200 | specified (2.10) |
| 8 | Delete the first share; reuse the old link token on `GET /projects/{P}`; `POST /shares/{hash}/auth {}` again | 400 code 13003; 404 code 3006 | specified (2.9) |
Teardown: delete shares and project.

## TC-INT-SHR-04 Revocation, assignment and cleanup
Priority P1. Requirements: SRS-F-003.4, SRS-F-005.1, SRS-F-006.1, SRS-F-006.2, SRS-F-006.3.
Data: A owns `P` with child `C`, task `T` in `P`, task `T2` in `C`; B's id read from `GET /user`; team `Team` with B as member.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | Assign B to `T` before any share: `PUT /tasks/{T}/assignees {user_id: B}` | 403 code 7003 | specified (3.1) |
| 2 | Share `P` with B at level 1 (`PUT /projects/{P}/users`); assign B to `T`; assign B to `T2` (child inherits access) | 201 each; B listed in the assignees of both tasks | specified (3.2) |
| 3 | Assign B to `T` again; assign user id 99999 | 400 code 4021; 404 code 1005 | specified (3.2) |
| 4 | Remove the share: `DELETE /projects/{P}/users/{B}` | 200 | specified (2.4) |
| 5 | B immediately: `GET /projects/{P}`, `GET /projects/{P}/tasks`, `GET /tasks/{T}` | 403, 403 (code 7003), 403 | specified (2.4) |
| 6 | A re-reads `T` and `T2` | B is no longer in the assignees of either task (descendant included) | specified (3.3 and observed, group 11) |
| 7 | Repeat with a **team share** (B reaches `P` only through the team): share `P` with `Team` at level 1, assign B to `T` and `T2`, delete the team share (`DELETE /projects/{P}/teams/{Team}`) | 200; B gets 403 at once; B removed from the assignees of both tasks | specified (observed, group 11) |
| 8 | Cleanup only on real loss of access: B holds a direct share **and** a team share on `P` and is assigned to `T`; delete the direct share only | 200; B still reads `P` (200) and **stays assigned** to `T` | recorded (observed, group 11) |
Teardown: delete project, team.

## TC-INT-INH-01 Inheritance and nearest grant
Priority P1. Requirements: SRS-F-004.1, SRS-F-004.2, SRS-F-004.3, SRS-F-004.4.
Data: A owns `R` > `C` > `G` (parent, child, grandchild), each with one task. B has no share initially. The effective level of B on a project is probed with two operations: **create task** (needs level 1) and **create link share** (needs level 2); a read is probed with `GET`.
| # | B's grants | Probe on `R` | Probe on `C` | Probe on `G` | Kind |
|---|---|---|---|---|---|
| 1 | read on `R` | read 200, write 403 | read 200, write 403, task of `C` readable | read 200, write 403 | specified (6.2, F-004.1) |
| 2 | read on `C` only | `GET` 403, `R` absent from `GET /projects` | read 200 | read 200; `C` and `G` present in `GET /projects` | specified (6.2, F-004.2) |
| 3 | write on `R`, read on `C` | task create 201 | task create **403** | task create **403** (nearest grant is `C`) | specified (F-004.3) |
| 4 | read on `R`, write on `C` | task create 403 | task create **201** | task create **201** | specified (F-004.3) |
| 5 | admin on `R`, read on `C` | link share 201 | link share **201** and task create **201** (admin cannot be lowered) | link share 201 | specified (F-004.4) |
Each row starts from a clean set of grants (delete previous shares first). After row 5 the grants are removed and B's access to all three is verified as 403 again.
Teardown: delete `R` (the tree goes with it).

## TC-INT-REL-01 Eleven relation kinds
Priority P2. Requirements: SRS-F-007.1, SRS-F-007.2.
Data: for every kind two fresh tasks `X`, `Y` in one project of A. Parameterised over the eleven kinds and their opposites:
| Kind from X to Y | Opposite expected on Y |
|---|---|
| subtask | parenttask |
| parenttask | subtask |
| related | related |
| duplicateof | duplicates |
| duplicates | duplicateof |
| blocking | blocked |
| blocked | blocking |
| precedes | follows |
| follows | precedes |
| copiedfrom | copiedto |
| copiedto | copiedfrom |
Steps for each row:
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | `PUT /tasks/{X}/relations {other_task_id: Y, relation_kind}` | 201 | specified (3.4) |
| 2 | `GET /tasks/{X}` and `GET /tasks/{Y}` | X shows the kind towards Y; Y shows the opposite kind towards X | specified (3.4) |
| 3 | `DELETE /tasks/{X}/relations/{kind}/{Y}` | 200; neither task shows the relation | specified (3.4) |
| 4 | Recreate the relation; delete task `Y` (`DELETE /tasks/{Y}`) | 200; X no longer shows any relation | specified (3.8, F-007.2) |
Teardown: delete the project.
Cost: 11 rows × about 8 calls.

## TC-INT-REL-02 Invalid and cross-user relations
Priority P2. Requirements: SRS-F-007.3, SRS-F-007.4, SRS-F-007.5, SRS-F-007.6, SRS-F-001.6, SRS-F-008.4.
Data: A owns projects `P1`, `P2` (tasks `X`, `Y`, `Z`, `W`); B owns a private project with task `TB`.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | Create `related` X to Y twice | 201, then **409 code 4008** | specified (3.4) |
| 2 | Create a relation of kind `nonsense` | **400 code 4007** | specified (3.4) |
| 3 | Relate Z to Z | **400 code 4010** | specified (3.6) |
| 4 | `subtask` X to Y, then `subtask` Y to X | 201, then **409 code 4023** | specified (3.6) |
| 5 | Chain `subtask` X>Y, Y>Z allowed; then Z>X | 201, 201, **409 code 4023** (three-cycle) | specified (3.6) |
| 6 | On fresh tasks: mutual `blocking` (A blocks B and B blocks A), mutual `precedes`, mutual `duplicateof` | 201 on every call (no cycle check) | specified (live test noted in findings explained) |
| 7 | Relate X (in `P1`) to W (in `P2`, both owned by A) | 201 | specified (3.7, F-007.5) |
| 8 | As A: relate X to B's private `TB` | 403; B's task shows no relation | specified (3.7) |
| 9 | As B: relate `TB` to A's task X | 403 | specified (3.7) |
| 10 | As B: create a project under A's private project (`PUT /projects {parent_project_id: P1}`); move a B project under it (`POST /projects/{id} {parent_project_id}`) | 403 on both | specified (6.4, F-001.6, F-008.4) |
Teardown: delete all projects.

## TC-INT-KAN-01 Default structure and buckets
Priority P2. Requirements: SRS-F-009.1, SRS-F-009.2, SRS-F-009.3, SRS-F-009.4, SRS-F-009.5, SRS-F-009.6.
Data: a new project `P` of A for each block (the destructive blocks need their own project). Bucket contents are read from `GET /projects/{P}/views/{V}/tasks?per_page=50`.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | Create `P`; `GET /projects/{P}/views`; `GET .../views/{V}/buckets` | a view "Kanban" exists; buckets To-Do, Doing, Done with limit 0; view `default_bucket_id` = To-Do, `done_bucket_id` = Done | specified (4.1) |
| 2 | Create a task without a bucket; read the view listing | the task is in To-Do | specified (4.2) |
| 3 | `GET .../buckets` | entries carry no tasks (the list does not embed tasks); the view listing does | specified (F-009.6) |
| 4 | Create bucket `Extra`; create a task directly in it (`PUT /projects/{P}/tasks {bucket_id}`); delete `Extra` | 201; 200; the task is now in To-Do (default) | specified (4.3) |
| 5 | Delete the default bucket To-Do while others exist | 200; the view's `default_bucket_id` becomes 0 | specified (4.4, F-009.5) |
| 6 | Delete buckets until one remains; delete the last | 200 each; last: **412 code 10003** | specified (4.4) |
Teardown: delete projects.

## TC-INT-KAN-02 Done synchronisation
Priority P2. Requirements: SRS-F-010.1, SRS-F-010.2, SRS-F-010.3, SRS-F-010.4.
Data: project `P` with default Kanban; task `T` in To-Do.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | Move `T` into the done bucket (`POST /projects/{P}/views/{V}/buckets/{Done}/tasks {task_id, bucket_id, project_view_id}`) | 200; `GET /tasks/{T}` has `done = true` | specified (4.5, F-010.1) |
| 2 | Move `T` into Doing | 200; `done = false` (F-010.4) | specified (4.7) |
| 3 | Mark `T` done with a complete v1 update (`POST /tasks/{T} {title, done: true}`) | 200; the view listing shows `T` in Done (F-010.2) | specified (4.6) |
| 4 | Un-mark: `POST /tasks/{T} {title, done: false}` | 200; `T` is in To-Do, the default bucket (F-010.3) | specified (4.7) |
Teardown: delete the project.

## TC-INT-KAN-03 Work-in-progress limit
Priority P2. Requirements: SRS-F-011.1, SRS-F-011.2, SRS-F-011.3, SRS-F-011.5.
Data: project `P`; bucket `Limited` with limit 2 holding tasks `T1`, `T2`; tasks `T3` (in To-Do) and `T4`.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | Move `T3` into `Limited` (bucket task move) | **412 code 10004**; `T3` stays in To-Do | specified (4.8) |
| 2 | Create a task directly in `Limited` (`PUT /projects/{P}/tasks {bucket_id}`) | **412 code 10004**; no task created | specified (4.8) |
| 3 | The same two operations through API v2 (`PUT v2 /projects/{P}/views/{V}/buckets/{Limited}/tasks {task_id, project_view_id}`, `POST v2 /projects/{P}/tasks {bucket_id}`) | 412, `code: 10004`, problem body (`title`, `detail`, `status`) | specified (BR-13, observed, group 11) |
| 4 | Update `Limited` with limit -1 (`POST /projects/{P}/views/{V}/buckets/{Limited}`) | **412 code 2002** | specified (4.8) |
| 5 | Lower the limit to 1 while the bucket holds 2 | 200; the bucket still holds 2 tasks (over its limit) | recorded (F-011.5) |
Reordering inside a full bucket (SRS-F-011.4) is verified from the source only.
Teardown: delete the project.

## TC-INT-TRH-01 Trash and recovery
Priority P1. Requirements: SRS-F-014.1, SRS-F-014.2, SRS-F-014.3, SRS-F-014.4, SRS-F-014.5, SRS-F-014.7.
Data: A owns tree `P` > `C`, each with a task; disposable user `T` (registered for this case only) for the Inbox.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | Delete task `T1` with v1 and another with v2 (`DELETE /tasks/{id}`, `DELETE v2 /tasks/{id}`) | v1 200 with message; v2 204 | specified (5.7, F-014.1) |
| 2 | `GET /tasks/{T1}`, `GET v2 /tasks/{T2}` | 404 code 4040 on both | specified (5.7, F-014.2) |
| 3 | `GET v2 /tasks/deleted` | lists both tasks | specified (5.7, F-014.3) |
| 4 | `POST v2 /tasks/{T1}/restore`; read it | 200; readable again with its project | specified (5.7, F-014.4) |
| 5 | `DELETE v2 /tasks/{T2}/permanent` (204); then `POST v2 /tasks/{T2}/restore` | 204; **404 code 4002** | specified (5.7, F-014.5) |
| 6 | Delete `P` (v1 `DELETE /projects/{P}` and in a second run v2); `GET /projects/{C}`, tasks of `C` | descendants: **404 code 3018**; `GET v2 /projects/deleted` lists `P` only | specified (5.8, F-014.2, F-014.3) |
| 7 | `POST v2 /projects/{P}/restore` | 200; `P`, `C` and all tasks readable again | specified (5.8, F-014.4) |
| 8 | As user `T`: find the default project (title Inbox); archive it; then delete it (`DELETE /projects/{Inbox}`); read `GET /user` (`settings.default_project_id`) | archive 412 code 3013 (the counterpart of SRS-F-015.5); delete 200; `default_project_id` is 0 | specified (6.6, F-014.7) |
Not tested: the 30-day retention (SRS-F-014.6, source only).
Teardown: delete projects; the disposable user stays (cannot be removed).
Auth cost: 2 (register, sign in).

## TC-INT-CSV-01 CSV import
Priority P2. Requirements: SRS-F-016.1, SRS-F-016.2, SRS-F-016.3, SRS-F-016.4, SRS-F-016.5, SRS-F-016.6, SRS-F-016.7, SRS-F-016.8, SRS-F-016.9, SRS-F-016.10.
Data: disposable user `C` (registered for this case). CSV files are built in the test (quoted properly). Calls: `PUT /migration/csv/detect`, `/preview`, `/migrate` (multipart with `import` file and `config` JSON), `GET /migration/csv/status`. Before every import the status record is read; after it the test **polls for a new finished run** (timeout 60 s). The import project is found by the difference of `GET /projects` before and after.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | Detect on four files with the same data using comma, semicolon, tab and pipe separators | `delimiter` equals the used separator in each; a suggested mapping lists every column | specified (7.4, F-016.1) |
| 2 | Detect date formats on three samples (`02/01/2006`, `02.01.2006`, `01/02/2006` styles) | detected formats `02/01/2006`, `02.01.2006`, `01/02/2006`; with an explicit format all three give the due date 2027-12-25 | recorded (7.4) |
| 3 | Preview a 3-row title-only file | 200; `total_rows` 3 and the first tasks listed | specified (7.1, F-016.2) |
| 4 | Migrate the same file | 200 "Migration was started successfully."; polling ends with a finished run | specified (7.1, F-016.3) |
| 5 | A new project "Imported from CSV" holds 3 tasks; import again: another project with the same name exists (two in total) | as stated | specified (7.1, F-016.5) |
| 6 | Start an import of a large file (400 rows) and immediately a second `migrate` | second answers **412 code 14005** (if the first has already finished, retry with 1500 rows; the case reports "inconclusive" rather than pass) | specified (7.1, F-016.4) |
| 7 | Mapping file: priorities `low, medium, high, urgent, 0, 3, 5, 9, abc`; done values `true, yes, 1, done, completed, false, no, maybe` | priorities 2, 3, 4, 5, 0, 3, 5, **5** (clamped), **0**; done true for the first five values and false for the last three | specified (7.2, F-016.6, F-016.7) |
| 8 | Labels `a,b` in one cell; due date and description | tasks carry the labels `a` and `b`; due date and description kept | specified (7.2, F-016.8) |
| 9 | Empty file (detect); migrate with no `config`; migrate with `{"mapping": "nonsense"}` | **400 code 14012**; **400**; **400 code 14016** | specified (7.3, F-016.9) |
| 10 | Mapping with no title column; rows with an empty and a blank title | accepted (200); tasks titled **"Untitled Task"** | recorded, tag `@D-03` (7.3, F-016.10) |
Teardown: delete every project created by the imports.
Auth cost: 2.

## TC-INT-AUT-01 Sessions and API tokens
Priority P2. Requirements: SRS-F-018.2, SRS-F-018.3, SRS-F-018.4, SRS-F-018.5, SRS-F-018.6.
Data: user A's recorded sign-in from `globalSetup` (token claims and the `Set-Cookie` header attributes, stored there); API tokens created during the case.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | Decode the recorded session token: `exp - iat` | 600 seconds | specified |
| 2 | Inspect the recorded `Set-Cookie` of the sign-in | cookie `vikunja_refresh_token`, `Path=/api/v1/user/token/refresh`, `Max-Age=259200` (3 days), `HttpOnly`, `SameSite=Lax` | specified: HttpOnly and SameSite; name, path and lifetime recorded (observed, group 11) |
| 3 | `POST /user/token/refresh` without the cookie | **401 code 16005** | specified (8, F-018.2) |
| 4 | `PUT /tokens {title, expires_at: tomorrow, permissions: {tasks: [read_all]}}` | 201; value starts with `tk_`, 43 characters | specified (8.3) |
| 5 | `GET /tokens` | the list does not contain the token value | specified (8.3) |
| 6 | With the token: `GET /tasks`; `GET /projects`; `PUT /projects/{P}/tasks` | 200; **401 code 11**; **401 code 11** (not 403) | specified (8.3) |
| 7 | Revoke it (`DELETE /tokens/{id}`) and use it | 401 | specified (8.4) |
| 8 | Create a token expiring in 4 seconds; use it; poll until the next use | 200 first; 401 within 15 seconds | specified (8.4) |
| 9 | Unknown permission group (`{nonsense: [read_all]}`); no expiry date | **400 code 14002**; **412** | specified (8.4, F-018.6) |
Teardown: revoke all tokens created.
Auth cost: 0 (no sign-in).

## TC-INT-AUT-04 Token with an expiry date in the past (known issue D-06)
Priority P2. Requirements: SRS-F-018.7.
Implemented with `it.failing`: the test asserts the **expected** behaviour and is reported as passed while the defect exists; it turns red when the defect is fixed, which is the signal to remove the tag. It is a separate case so that a known issue never blocks the gate of TC-INT-AUT-01.
Preconditions: smoke and contract passed. Data: user A's session.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | `PUT /tokens` with `expires_at` one day in the past and a valid permission group | expected: refused with a 4xx answer. **Currently 201** (D-06) | known issue `@D-06` (specified, SRS-F-018.7) |
Teardown: revoke the token if it was created.

## TC-INT-AUT-02 Account lock
Priority P1. Requirements: SRS-F-018.1, SRS-F-019.2, SRS-F-019.3, SRS-F-019.4, SRS-NF-003, SRS-NF-002.
Serial stage, first. Data: disposable user `L` (never A or B). Attempts are **paced** by the authentication gate (one every 7.5 seconds, so that the per-IP limit never answers 429 before the lock); the case lasts about 100 seconds and has a timeout of 180 seconds.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | Register `L`, sign in, keep the token; `GET /user` | 200 | precondition |
| 2 | Sign in with an unknown user name and with `L` plus a wrong password; compare status and body | both **403 code 1011**, same message (no user enumeration) | specified (8.1, F-018.1, NF-003) |
| 3 | Sign in with a user name of an unknown user and **no password**, and with an empty body (neither names `L`, so neither counts towards its failures) | **400 code 1004** | specified (8.1) |
| 4 | Continue wrong-password sign-ins of `L` up to 10 consecutive failures | each 403 code 1011 | specified |
| 5 | Sign in as `L` with the **correct** password | **412 code 1040** | specified (8.2, F-019.2) |
| 6 | Use the token obtained in step 1 | rejected (401) | to observe (F-019.3 session revocation, BRD says confirmed) |
| 7 | Sign in as B | 200 (the lock affects `L` only) | specified (F-019.4) |
| 8 | Password reset unlocks the account | not executed: needs e-mail | source only (S part of F-019.3) |
Teardown: none (the user stays locked).
Auth cost: about 16 over 100 seconds.

## TC-INT-AUT-03 Per-IP rate limit
Priority P1. Requirements: SRS-F-019.1, SRS-NF-002.
Serial stage, **last**. Data: none. Sign-ins use an unknown user name, so no real account is touched or locked.
| # | Action | Expected | Kind |
|---|---|---|---|
| 1 | Wait until the authentication gate shows no sign-in during the previous 65 seconds | computed wait, not a fixed sleep | precondition |
| 2 | Send rapid sign-ins (`POST /login`) with an unknown user, without gate pacing, until the first 429 (stop after 15) | attempts 1 to 10 answer 403; the first **429 is the 11th attempt** (10 per minute; observed from a clean window, header remaining 9 down to 0) | specified (SRS corrected, group 8) |
| 3 | Inspect the 429 | headers `Retry-After` (seconds, 1 to 60), `X-Ratelimit-Limit: 10`, `X-Ratelimit-Remaining`, `X-Ratelimit-Reset` | specified (8.2) |
| 4 | Registration is limited the same way | after the window, rapid `POST /register` with an invalid e-mail answer 429 at the 11th | to observe (BRD: sign-in and registration) |
| 5 | Restore the environment: poll one sign-in of an unknown user until it answers 403 again (timeout 75 s) | the limit is released | postcondition |
Teardown: none.
Auth cost: about 25 calls, last in the run.

---

## Decisions to take before coding
1. Add the clauses marked "added" to the QAP baseline rows (SRS-F-006.1 to 006.3 on SHR-04, F-009.5 and F-009.6 on KAN-01, F-011.5 on KAN-03, F-018.1 and the two non-functional requirements on AUT-02, F-008.4 on REL-02).
2. TC-INT-CSV-01 step 6 depends on timing (the first import must still run). Accept an "inconclusive" outcome reported as skipped, or provide a bigger file by default?
3. TC-INT-AUT-02 lasts about 100 seconds: accepted for the serial stage?
4. Steps of kind **to observe** were then run against the instance (group 11) and updated in this document. Still to observe: TC-INT-AUT-02 step 6 (token after a lock) and TC-INT-AUT-03 step 4 (registration limit), which the first run of those long cases decides.
