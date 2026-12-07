# Software Requirements Specification (SRS)

## Vikunja task management platform: verifiable requirements

| Field | Value |
|---|---|
| Document | SRS |
| Version | 1.0 (draft for review) |
| Date | 2026-11-21 |
| System under test | Vikunja **v2.8.0** (source commit `6e788bf87cebe50e2b8d034b213fcf94ae5449ee`) |
| Parent document | BRD v1.0 (business rules `BR-nn`) |
| Related | QAP (test strategy), `docs/requirements/error-code-catalog.md` (error codes), `docs/exploratory-testing/findings.md` (evidence) |

## 1. Introduction

### 1.1 Purpose
This document specifies the externally observable behaviour of Vikunja in verifiable terms. Every requirement is traceable to one or more business rules of the BRD and is written so that a test case can pass or fail against it.

### 1.2 Conventions
- **must** (and "is refused", "answers") marks a mandatory behaviour that was confirmed on the running application (and, where stated, in the source). **should** marks an expectation that the product does not currently meet (a recorded discrepancy).
- Requirement identifiers: `SRS-F-nnn` (functional group) with clauses `SRS-F-nnn.m`; `SRS-NF-nnn` (non-functional). Test cases cite the clause identifier.
- Layout of every requirement: an identifier, a short **title** that names the topic, a plain-language **description** for non-technical readers, and, at the end of the description, the **acceptance** criterion (the exact status or code a test checks). SquashTM receives the same title and description.
- HTTP statuses and Vikunja error codes are those observed; the full table is in `error-code-catalog.md`. "v1" and "v2" denote `/api/v1` and `/api/v2`. Where a clause names one status for both versions, v2 additionally returns the RFC 9457 error shape (`title`, `detail`, `status`).
- Verification levels: **C** contract/API (black box against the API), **I** integration (multi-step scenarios and permissions), **E** end to end (browser), **P** performance, **S** source-confirmed only.
- Priority: **H** high (security, data integrity), **M** medium, **L** low.

### 1.3 Scope
As defined in BRD section 3. Out-of-scope features are not specified here.

## 2. Overall description

### 2.1 System context
Vikunja is a single Go service (`code.vikunja.io/api`) exposing a REST API v1 (Echo), a REST API v2 (Huma, OpenAPI 3.1) and the embedded web application. State is stored in PostgreSQL; counters (failed logins, rate limits) use a key-value store; background jobs handle trash retention, export expiry, session cleanup and token-expiry checks.

### 2.2 Interfaces
| Interface | Location | Notes |
|---|---|---|
| REST API v1 | `/api/v1`, spec `/api/v1/docs.json` (Swagger 2.0, 128 paths) | Frozen; deprecation announced for a later release |
| REST API v2 | `/api/v2`, spec `/api/v2/openapi.json` (OpenAPI 3.1, 146 paths) | Current; PATCH, RFC 9457 errors, list envelope |
| Web application | `/` | Used for end-to-end flows |
| Instance information | `GET /api/v1/info` | Public; reports version and enabled features |

### 2.3 Environment constraints
Sign-in and registration are limited to 10 calls per minute per IP address; sessions last 10 minutes; imports are asynchronous; no mail server is available; users and sessions cannot be deleted through the API. These constraints shape every test (see QAP).

### 2.4 Assumptions
The BRD assumptions apply. Requirements describe v2.8.0 only.

## 3. Functional requirements
Each clause has a short **Title** that names the topic and a **Description** written for readers who are not technical. The description explains what the product does and why it matters, and ends with the **Acceptance** criterion: the exact observable result (HTTP status, Vikunja error code) that a test checks.

### SRS-F-001 Access isolation (BR-01; priority H)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-001.1 | Other users' data is refused | Every person has their own private space. If someone asks to see or touch a project, task, board column, task link or share that belongs to another person and has not been shared with them, the system must say no and show nothing about it.<br>**Acceptance:** HTTP 403 with no data in the body (v1 codes 0 or 7003). | C, I |
| SRS-F-001.2 | Project list shows only accessible projects | When a person opens their list of projects they must see only the projects they own or that were shared with them, never projects of strangers.<br>**Acceptance:** the project list contains exactly the owned and granted projects. | C |
| SRS-F-001.3 | Task search stays inside accessible projects | Searching for tasks must look only inside the projects the person is allowed to see, so a search can never reveal a task from someone else's project.<br>**Acceptance:** search results contain only tasks of accessible projects. | C |
| SRS-F-001.4 | Changing another user's task is refused | If someone tries to edit or delete a task in a project they cannot access, the system must refuse, and the task must stay exactly as it was.<br>**Acceptance:** HTTP 403 and the task is unchanged afterwards. | C, I |
| SRS-F-001.5 | Missing or invalid sign-in token is refused | A request that carries no sign-in token, or one that is damaged, expired or cancelled, is treated as coming from nobody and is refused.<br>**Acceptance:** HTTP 401, Vikunja code 11. | C |
| SRS-F-001.6 | Linking to inaccessible items is refused | A person cannot create a project under, or a link to, a parent project or task they have no access to. This prevents reaching into someone else's data through a new item.<br>**Acceptance:** HTTP 403. | C |

### SRS-F-002 Shares and permission levels (BR-02, BR-03; priority H)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-002.1 | Three kinds of share, three levels | A project can be shared with one person, with a whole team, or through a web link. Each share is given one of three levels: 0 read only, 1 read and write, 2 administrator. All kinds of share offer all three levels.<br>**Acceptance:** creating a user, team or link share at level 0, 1 and 2 answers HTTP 201. | C |
| SRS-F-002.2 | Read level only views | With read-only access a person can look at the project and its tasks but cannot add, change or delete anything.<br>**Acceptance:** viewing succeeds; creating, editing or deleting a task answers HTTP 403. | I |
| SRS-F-002.3 | Read and write level edits tasks, not the project | With read and write access a person can add, change and delete tasks, but cannot delete the project itself or manage its link shares.<br>**Acceptance:** task create, edit and delete succeed; project deletion and link-share management answer HTTP 403. | I |
| SRS-F-002.4 | Admin level manages sharing and deletion | With administrator access a person can also manage link shares and delete the project.<br>**Acceptance:** link-share management and project deletion succeed. | I |
| SRS-F-002.5 | Owner and instance administrator always have full access | The creator of a project always holds every administrator right on it. Operators of the whole installation (instance administrators) can reach every project.<br>**Acceptance:** the owner can perform every level 2 operation; an instance administrator can open any project. | I, S |
| SRS-F-002.6 | A team share covers all members, now and later | Sharing with a team gives the chosen level to everyone in the team, including people who join the team afterwards.<br>**Acceptance:** every current member, and a member added later, holds the team share's level. | I |
| SRS-F-002.7 | Changing a share level takes effect at once | When an owner raises or lowers someone's level, the new level applies immediately, with no need to sign in again.<br>**Acceptance:** the update answers HTTP 200 and the next request is evaluated at the new level. | I |

### SRS-F-003 Share management and revocation (BR-04, BR-05; priority H)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-003.1 | Only admins list link shares | The list of web links that give access to a project is sensitive, so only administrators and the owner may see it; people with read or read-and-write access are refused.<br>**Acceptance:** HTTP 403 (code 1) for levels 0 and 1; allowed for level 2 and the owner. | I |
| SRS-F-003.2 | A link share cannot be edited | A web link share is never modified. To change it, the old link is deleted and a new one is created. Trying to update it is rejected.<br>**Acceptance:** update by POST or PUT answers HTTP 405. | C |
| SRS-F-003.3 | Password-protected links check the password | A link can be protected by a password. Opening it without a password, or with a wrong one, must fail with different answers, and the right password must open it.<br>**Acceptance:** no password HTTP 412 (code 13001); wrong password HTTP 403 (code 13002); right password HTTP 200. | C |
| SRS-F-003.4 | Removing a share cuts access at once | When a person or team share is removed, that person can no longer read the project, immediately.<br>**Acceptance:** the next read answers HTTP 403. | I |
| SRS-F-003.5 | Deleting a link share kills the link | Once a link share is deleted, anyone holding the link or a pass already issued from it is locked out.<br>**Acceptance:** an issued token is refused with HTTP 400 (code 13003); authentication through the link's hash answers HTTP 404 (code 3006). | I |
| SRS-F-003.6 | Team administrator only manages the team | The "team administrator" flag lets a person manage who is in the team, nothing more. It does not give extra rights in projects shared with that team.<br>**Acceptance:** a team administrator whose project level is 0 is still refused task creation and link-share creation (HTTP 403). | I |

### SRS-F-004 Access inheritance across the hierarchy (BR-06; priority H)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-004.1 | Sharing a parent shares its sub-projects | Projects can be nested. If a person is given access to a parent project, they get the same level on every project below it.<br>**Acceptance:** the holder reaches all descendants at the same level. | I |
| SRS-F-004.2 | Sharing a child does not expose its parent | Access never flows upward. A person given access to a sub-project cannot open the project above it; they see the sub-project and what is under it, without the parent in their list.<br>**Acceptance:** the parent answers HTTP 403; the child and its descendants appear in the holder's project list without the ancestor. | I |
| SRS-F-004.3 | The closest grant wins below admin | When a person has different levels at two places in the tree, the one closest to the project in question applies, unless it is an administrator level. So a read grant on a child limits a write grant on its parent, and a write grant on a child raises a read grant on its parent.<br>**Acceptance:** read on the child plus write on the parent gives read on the child; write on the child plus read on the parent gives write on the child. | I |
| SRS-F-004.4 | An inherited admin level cannot be lowered | If a person is administrator on a parent project, a weaker grant placed on a sub-project cannot take that away.<br>**Acceptance:** the effective level on the child stays admin. | I |

### SRS-F-005 Cleanup after access loss (BR-07; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-005.1 | Assignments are removed when access is lost | When a person loses access to a project, they are automatically taken off every task of that project and of the projects below it, so no one stays "responsible" for work they can no longer see.<br>**Acceptance:** the person is absent from the assignees of those tasks. | I |
| SRS-F-005.2 | Subscriptions and webhooks are removed too | In the same situation the person's notification subscriptions and the automatic notifications (webhooks) they set up in those projects are also removed.<br>**Acceptance:** confirmed by reading the source code; not exercised in a running test. | S |

### SRS-F-006 Task assignment (BR-08; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-006.1 | Only people with access can be assigned | A task can be given only to someone who can access its project. Assigning anyone else is refused.<br>**Acceptance:** HTTP 403, code 7003. | C |
| SRS-F-006.2 | Assigning a user with access works | Assigning a person who has access succeeds and they appear in the task's list of assignees.<br>**Acceptance:** HTTP 201 and the user is listed among the assignees. | C |
| SRS-F-006.3 | Duplicates and unknown users are refused | Assigning the same person twice, or a person that does not exist, is refused with clear errors.<br>**Acceptance:** duplicate HTTP 400 (code 4021); unknown user HTTP 404 (code 1005). | C |

### SRS-F-007 Task relations (BR-09; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-007.1 | Eleven relation kinds, always two-sided | Tasks can be linked in eleven ways (for example subtask and parent task, blocking and blocked, duplicate of and duplicates). Creating one side automatically creates the opposite side on the other task.<br>**Acceptance:** creation answers HTTP 201 and the opposite relation exists (subtask/parenttask, related/related, duplicateof/duplicates, blocking/blocked, precedes/follows, copiedfrom/copiedto). | C |
| SRS-F-007.2 | Deleting a relation or task removes both sides | Removing a link between two tasks removes it from both. Deleting a task also removes the links other tasks had to it.<br>**Acceptance:** the relation disappears from both tasks. | C |
| SRS-F-007.3 | Invalid relations are refused | A link that already exists, a link of an unknown kind and a link from a task to itself are all rejected.<br>**Acceptance:** existing HTTP 409 (code 4008); invalid kind HTTP 400 (code 4007); same task HTTP 400 (code 4010). | C |
| SRS-F-007.4 | Cycles in subtasks are refused | A task cannot become its own ancestor through subtask or parent links (for example A under B under A).<br>**Acceptance:** HTTP 409 (code 4023). | C |
| SRS-F-007.5 | Relations across projects are allowed | Tasks in different projects can be linked, provided the person can access both tasks.<br>**Acceptance:** creation succeeds when both tasks are accessible. | I |
| SRS-F-007.6 | Only subtask and parent links are cycle-checked | The cycle check applies to subtask and parent links only. Two tasks may block each other, and "precedes" or "duplicate of" links are accepted without that check.<br>**Acceptance:** mutual blocking, precedes and duplicateof relations are accepted. | C |

### SRS-F-008 Project hierarchy (BR-10; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-008.1 | Projects can be created under a parent | A new project can be placed under an existing one, and it reports which project is its parent.<br>**Acceptance:** the created project returns its `parent_project_id`. | C |
| SRS-F-008.2 | Projects can be moved with their contents | A project can be moved under another parent or back to the top level, and everything below it moves along.<br>**Acceptance:** the move answers HTTP 200 and descendants follow. | C |
| SRS-F-008.3 | Impossible parents are refused | A project cannot be its own parent, cannot be placed under one of its own descendants, and cannot be placed under a project that does not exist.<br>**Acceptance:** itself HTTP 412 (code 3010); cycle HTTP 412 (code 3011); unknown parent HTTP 404 (code 3001). | C |
| SRS-F-008.4 | Placing under a read-only parent is refused | A person can only put a project under a parent where they are allowed to write.<br>**Acceptance:** HTTP 403. | I |
| SRS-F-008.5 | Deep nesting is supported | Projects can be nested at least twelve levels deep without problems.<br>**Acceptance:** a chain of 12 levels can be created and read. | C |

### SRS-F-009 Kanban buckets (BR-11; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-009.1 | New projects start with three columns | The board view (Kanban) of a new project has the columns To-Do, Doing and Done. New tasks start in To-Do (the default column) and finished tasks go to Done (the done column).<br>**Acceptance:** buckets To-Do, Doing, Done exist; To-Do is the default bucket and Done is the done bucket. | C |
| SRS-F-009.2 | New tasks land in the default column | A task created without saying which column it belongs to is placed in the default column.<br>**Acceptance:** the task's bucket is the default bucket. | C |
| SRS-F-009.3 | Deleting a column moves its tasks | When a column is deleted its tasks are not lost; they move to the default column.<br>**Acceptance:** the tasks are found in the default bucket. | C |
| SRS-F-009.4 | The last column cannot be deleted | A board always keeps at least one column.<br>**Acceptance:** HTTP 412 (code 10003). | C |
| SRS-F-009.5 | The default column can be deleted | Deleting the default column is allowed; the board then has no default column until one is chosen.<br>**Acceptance:** the deletion succeeds and the view has no default bucket. | C |
| SRS-F-009.6 | Column contents come from the task listing | To know which tasks are in a column, ask for the board's task listing; the column list itself does not contain tasks. Test scripts and integrations must do the same.<br>**Acceptance:** tasks are read from the view's task listing, the bucket list carries none. | C |

### SRS-F-010 Done-state consistency (BR-12; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-010.1 | Moving to the done column marks the task done | Dragging a task into the done column completes it.<br>**Acceptance:** the task's `done` flag becomes true. | C |
| SRS-F-010.2 | Marking done moves the task to the done column | Ticking a task as done puts it in the done column.<br>**Acceptance:** the task's bucket is the done bucket. | C |
| SRS-F-010.3 | Reopening moves the task back to the default column | Un-ticking a finished task returns it to the default column.<br>**Acceptance:** the task's bucket is the default bucket and `done` is false. | C |
| SRS-F-010.4 | Leaving the done column reopens the task | Dragging a finished task out of the done column makes it not done.<br>**Acceptance:** the task's `done` flag becomes false. | C |

### SRS-F-011 Work-in-progress limits (BR-13; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-011.1 | A full column refuses moved tasks | A column can have a limit on how many tasks it holds, to avoid overload. Moving another task into a full column is refused.<br>**Acceptance:** HTTP 412 (code 10004). | C |
| SRS-F-011.2 | A full column refuses new tasks | Creating a new task directly in a full column is refused as well.<br>**Acceptance:** HTTP 412 (code 10004). | C |
| SRS-F-011.3 | A negative limit is refused | A limit below zero makes no sense and is rejected.<br>**Acceptance:** HTTP 412 (code 2002). | C |
| SRS-F-011.4 | Reordering inside a full column is allowed | Changing the order of tasks within a column that is full is still possible, because the number of tasks does not change.<br>**Acceptance:** confirmed by reading the source code. | S |
| SRS-F-011.5 | Lowering a limit below the current count is accepted | If a limit is lowered under the number of tasks already in the column, the change is accepted and the column simply stays over its limit. This is recorded as the product's actual behaviour.<br>**Acceptance:** the update is accepted and the column holds more tasks than its limit. | C |

### SRS-F-012 Repeating tasks (BR-14; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-012.1 | Completing a repeating task reschedules it | When a repeating task is marked done, its dates move forward and the same task is reopened. No second task is created.<br>**Acceptance:** due, start and end dates advance, the task is not done, and the task count is unchanged. | C |
| SRS-F-012.2 | Fixed interval repeats | In the fixed-interval mode the due date moves forward by the chosen interval, for example every 7 days.<br>**Acceptance:** new due date = old due date + repeat interval. | C |
| SRS-F-012.3 | Monthly repeats clamp to month length | In the monthly mode the due date moves one month ahead. If the next month is shorter, the last day of that month is used: January 31 becomes February 28, then March 28.<br>**Acceptance:** Jan 31 gives Feb 28, then Mar 28. | C |
| SRS-F-012.4 | From-completion repeats count from today | In the "from current date" mode the next due date is the day the task was completed plus the interval, whatever the old due date was.<br>**Acceptance:** new due date = completion date + repeat interval. | C |
| SRS-F-012.5 | Unknown repeat mode should be refused | The product defines three repeat modes (0 to 2). A value outside them should be rejected, but the product currently accepts it. This is a recorded discrepancy (D-08).<br>**Acceptance:** a mode outside 0 to 2 is refused; the product currently accepts it (the specification text also mentions a value 3). | C |

### SRS-F-013 Duplication (BR-15; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-013.1 | A task copy keeps its main details | Duplicating a task creates a new task with the same title, description, priority, progress, due date, labels, assignees and reminders.<br>**Acceptance:** HTTP 201 and the listed fields are equal on the copy. | C |
| SRS-F-013.2 | A task copy leaves out comments and links | The copy does not include the original's comments or relations, but it is linked to the original with a "copied from" relation.<br>**Acceptance:** no comments or relations copied; a "copied from" relation to the original exists. | C |
| SRS-F-013.3 | A project copy is complete and named clearly | Duplicating a project creates a new project named "<title> - duplicate", owned by the person who copied it, with the tasks and the four standard views.<br>**Acceptance:** HTTP 201; title `<title> - duplicate`; owner is the caller; tasks and four default views are present. | C |
| SRS-F-013.4 | Shares and sub-projects are not copied | A project copy does not copy who it was shared with, unless that is requested (`duplicate_shares`), and never copies the sub-projects. The help page claims otherwise (D-01).<br>**Acceptance:** no shares unless `duplicate_shares` is true; no sub-projects. | C, S |
| SRS-F-013.5 | A copy can be placed under a parent | The copy may be placed under a parent project the person is allowed to write to.<br>**Acceptance:** the copy reports that parent. | C |

### SRS-F-014 Trash and recovery (BR-16; priority H)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-014.1 | Deleting sends items to the trash | Deleting a task or project does not destroy it at once; it moves to a trash.<br>**Acceptance:** delete answers HTTP 200 with a message (v1) or 204 (v2) and the item is in the trash. | C |
| SRS-F-014.2 | Trashed items cannot be read | A task in the trash cannot be opened, and neither can the projects below a trashed project. The error says the item is in the trash.<br>**Acceptance:** trashed task HTTP 404, code 4040; descendants of a trashed project HTTP 404, code 3018. | C |
| SRS-F-014.3 | The trash can be listed | The trash lists deleted tasks and deleted projects (for a project tree, only the project that was deleted).<br>**Acceptance:** the v2 trash endpoints list them. | C |
| SRS-F-014.4 | Restoring brings everything back | Restoring an item makes it readable again; restoring a project restores the projects and tasks below it.<br>**Acceptance:** after the v2 restore the item, its descendants and its tasks can be read. | C |
| SRS-F-014.5 | Permanent deletion cannot be undone | After an item is deleted for good, it cannot be restored.<br>**Acceptance:** restore answers HTTP 404, code 4002. | C |
| SRS-F-014.6 | The trash keeps items for 30 days | Items stay in the trash for 30 days and are then removed for good by a background job.<br>**Acceptance:** confirmed by reading the source code (retention period of 30 days). | S |
| SRS-F-014.7 | The Inbox project can be deleted by its owner | Every user has a default project called Inbox. Its owner may delete it, and the "default project" setting is then cleared.<br>**Acceptance:** deletion succeeds and the user's default project setting is empty. | C |

### SRS-F-015 Archiving (BR-17; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-015.1 | Archiving covers the whole tree | Archiving a project archives all the projects below it too.<br>**Acceptance:** every descendant reports `is_archived` true. | C |
| SRS-F-015.2 | Archived projects are read-only | In an archived tree tasks cannot be created, edited or deleted.<br>**Acceptance:** HTTP 412. | C |
| SRS-F-015.3 | Archived projects are hidden from lists | The normal project list does not show archived projects.<br>**Acceptance:** archived projects are absent from the default list. | C |
| SRS-F-015.4 | Unarchiving restores editing | Taking a project out of the archive makes it editable again.<br>**Acceptance:** task creation succeeds again. | C |
| SRS-F-015.5 | The Inbox cannot be archived | The default Inbox project is always kept active.<br>**Acceptance:** HTTP 412, code 3013. | C |

### SRS-F-016 CSV import (BR-18; priority H)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-016.1 | The import detects the file layout | When a CSV file is uploaded the system works out how it is laid out: the separator, quote character, date format and a suggested match of columns to task fields. Comma, semicolon, tab and pipe separators are understood.<br>**Acceptance:** the detect step returns delimiter, quote character, date format and a suggested mapping for the four separators. | C |
| SRS-F-016.2 | A preview shows what would be imported | Before importing, the person can preview the number of rows and the first tasks the chosen settings would create.<br>**Acceptance:** the preview step returns the row count and the first tasks. | C |
| SRS-F-016.3 | The import runs in the background | Starting the import answers right away and the work continues in the background; progress is read from a status.<br>**Acceptance:** the migrate step answers HTTP 200 "started" and completion is reported by the migration status. | C |
| SRS-F-016.4 | Only one import at a time | Starting a second import while one is running is refused.<br>**Acceptance:** HTTP 412 (code 14005). | C |
| SRS-F-016.5 | Imported tasks go into a new project | Every import creates a new project named "Imported from CSV" for rows that do not name a project, so imports never mix with existing work.<br>**Acceptance:** a new project "Imported from CSV" exists after each import. | C |
| SRS-F-016.6 | Priority words become numbers | The priority words low, medium, high and urgent become 2, 3, 4 and 5. Numbers are kept between 0 and 5, and a value that cannot be read becomes 0.<br>**Acceptance:** low=2, medium=3, high=4, urgent=5; numeric priority limited to 0 to 5; unparsable gives 0. | C |
| SRS-F-016.7 | Done words mark tasks as done | The values true, yes, 1, done and completed mark a task as finished; anything else leaves it open.<br>**Acceptance:** those five values give `done` true; other values give false. | C |
| SRS-F-016.8 | Labels and dates are interpreted | Labels in one cell are split at commas. Dates are read with the date format chosen or detected.<br>**Acceptance:** labels split on commas; dates parsed with the configured or detected format. | C |
| SRS-F-016.9 | Bad files and settings are refused | An empty file, a missing configuration and an invalid configuration each produce a clear error.<br>**Acceptance:** empty file HTTP 400 (code 14012); missing configuration HTTP 400; invalid configuration HTTP 400 (code 14016). | C |
| SRS-F-016.10 | Tasks without a title get a placeholder | A row without a title is imported with the title "Untitled Task", and a mapping without any title column is accepted. The help page says the title is required (D-03).<br>**Acceptance:** the imported task is titled "Untitled Task"; a mapping without a title column is accepted. | C |

### SRS-F-017 Data export and re-import (BR-19; priority M)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-017.1 | Exporting requires the password | A person can export all their data, but must enter their account password to start it.<br>**Acceptance:** a wrong password answers HTTP 403 (code 1011); a correct one answers HTTP 200. | C |
| SRS-F-017.2 | The export is available for seven days | The export status shows an identifier, the size and an expiry date seven days ahead. Downloading asks for the password again. The request message promises an e-mail although the export is ready at once (D-09).<br>**Acceptance:** the status reports id, size and expiry 7 days ahead; the download requires the password. | C |
| SRS-F-017.3 | The export holds data but no secrets | The export file contains the data, the saved filters and the version, and never a password or access token.<br>**Acceptance:** the archive contains `data.json`, `filters.json` and `VERSION`, and no password or token. | C |
| SRS-F-017.4 | An export can be imported again | Importing the export file restores the projects for the person who imports it. The documented method (POST) is refused, the working one is PUT (D-04).<br>**Acceptance:** PUT `/api/v1/migration/vikunja-file/migrate` restores the exported projects; the documented POST answers HTTP 405. | C |
| SRS-F-017.5 | Re-import should not duplicate default items | Importing an export should not create a second Inbox project or a second "My Open Tasks" filter. The product currently does (D-05, still to be verified).<br>**Acceptance:** no duplicate Inbox or "My Open Tasks"; currently duplicated. | C |

### SRS-F-018 Authentication, sessions and API tokens (BR-20; priority H)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-018.1 | Wrong credentials never reveal the account | Signing in with a wrong password and signing in with a name that does not exist give exactly the same answer, so an attacker cannot learn which names exist. Missing credentials give a different, clear error.<br>**Acceptance:** both cases HTTP 403 (code 1011); missing credentials HTTP 400 (code 1004). | C |
| SRS-F-018.2 | Sessions last ten minutes and renew safely | A sign-in token is valid for 600 seconds. Sign-in also sets a protected renewal cookie (HttpOnly, SameSite); renewing without it is refused.<br>**Acceptance:** token lifetime 600 seconds; the refresh cookie is HttpOnly and SameSite; refresh without cookie HTTP 401 (code 16005). | C |
| SRS-F-018.3 | API tokens are shown only once | Programs can use long-lived API tokens. Each token starts with `tk_`, is displayed only when created and can never be shown again.<br>**Acceptance:** prefix `tk_`; the value is returned only at creation and never in listings. | C |
| SRS-F-018.4 | API tokens are limited to what was granted | A token works only for the areas of the product it was granted for; any other area is refused.<br>**Acceptance:** other routes answer HTTP 401 (code 11). | C |
| SRS-F-018.5 | Revoked and expired tokens stop working | A token that was cancelled, or whose expiry date has passed, is rejected.<br>**Acceptance:** HTTP 401. | C |
| SRS-F-018.6 | Invalid token requests are refused | Creating a token with an unknown permission group, or without an expiry date, is refused.<br>**Acceptance:** unknown group HTTP 400 (code 14002); missing expiry HTTP 412. | C |
| SRS-F-018.7 | A token already expired should be refused | Creating a token whose expiry date is already in the past should be rejected, but the product accepts it and only refuses it when used (D-06).<br>**Acceptance:** creation with a past expiry should be refused; the product currently accepts it. | C |

### SRS-F-019 Brute-force protection (BR-21; priority H)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-019.1 | Sign-in attempts are rate limited | To stop guessing, sign-in and registration are limited per internet address. Ten attempts are allowed within a minute; from the eleventh the system answers "too many requests" and says when to retry.<br>**Acceptance:** attempts 1 to 10 within a minute are processed; HTTP 429 with `Retry-After` (60) and `X-Ratelimit-*` headers from the 11th attempt in a minute. | C |
| SRS-F-019.2 | Ten failed sign-ins lock the account | After ten failed sign-ins in a row the account is locked, even the right password is then refused.<br>**Acceptance:** HTTP 412 (code 1040) even with the right password. | C, I |
| SRS-F-019.3 | A lock ends sessions; a reset unlocks | Locking an account signs out its current sessions and creates a password-reset token. Resetting the password unlocks the account.<br>**Acceptance:** sessions revoked, reset token issued, password reset unlocks (partly confirmed by reading the source code). | I, S |
| SRS-F-019.4 | A lock affects only that account | Other people's accounts keep working while one account is locked.<br>**Acceptance:** sign-in of another account still succeeds. | I |

### SRS-F-020 API contract rules for clients (priority H)
| Clause | Title | Description | Ver. |
|---|---|---|---|
| SRS-F-020.1 | v1 updates replace the whole task | In the older interface (v1), saving a task replaces everything: any field left out is reset to empty (labels are the exception). Client programs must always send the complete task.<br>**Acceptance:** `POST /api/v1/tasks/{id}` resets omitted fields; labels are kept. | C |
| SRS-F-020.2 | v2 updates change only what is sent | In the newer interface (v2), a partial update changes only the fields that are sent and leaves the others alone.<br>**Acceptance:** `PATCH /api/v2/tasks/{id}` changes only the fields sent. | C |
| SRS-F-020.3 | Lists are capped at 50 per page | A list never returns more than 50 items per page, however many are requested. v1 returns a plain list with paging information in headers; v2 returns an envelope with `items`, `page`, `per_page`, `total` and `total_pages`.<br>**Acceptance:** at most 50 items; v1 array plus pagination headers; v2 envelope with the five fields. | C |
| SRS-F-020.4 | Standard answers to create, delete and invalid input | Creating answers "created", deleting answers "ok" with a message in v1 and "no content" in v2, and a task without a title is rejected (400 in v1, 422 in v2).<br>**Acceptance:** create HTTP 201; delete HTTP 200 with message (v1) and 204 (v2); empty title HTTP 400 (code 4001) on v1 and HTTP 422 on v2. | C |
| SRS-F-020.5 | "Not found" carries the same code in v1 and v2 | When a task or project does not exist, both interface versions report the same Vikunja error code, so client programs can handle them the same way.<br>**Acceptance:** task 4002 and project 3001 on both versions. | C |
| SRS-F-020.6 | Interface descriptions are public | The technical descriptions of both interfaces (OpenAPI) can be downloaded from the running system without signing in.<br>**Acceptance:** the specifications of v1 and v2 are served publicly. | C |

## 4. Non-functional requirements
| Id | Category | Title | Description | Ver. |
|---|---|---|---|---|
| SRS-NF-001 | Security | No disclosure of other users' data | No part of the product may reveal the content of another person's data, and a refusal must not leak details about the item that was refused.<br>**Acceptance:** refusals carry only the standard message and no resource detail. | C, I |
| SRS-NF-002 | Security | Guessing passwords is limited | Both the per-address limit and the account lock make it impractical to guess a password (see SRS-F-019).<br>**Acceptance:** SRS-F-019 is satisfied. | C |
| SRS-NF-003 | Security | Errors do not reveal whether a user exists | The sign-in error is the same for a wrong password and an unknown user (see SRS-F-018.1).<br>**Acceptance:** SRS-F-018.1 is satisfied. | C |
| SRS-NF-004 | Security | The export contains no credentials | A data export must never contain passwords or tokens (see SRS-F-017.3).<br>**Acceptance:** SRS-F-017.3 is satisfied. | C |
| SRS-NF-005 | Reliability | A failed operation changes nothing | If an operation is refused or fails, stored data must stay exactly as it was before (for example a refused update, SRS-F-001.4).<br>**Acceptance:** after a refused request the data is unchanged. | C |
| SRS-NF-006 | Data retention | Trash for 30 days, exports for 7 days | Deleted items are kept in the trash 30 days, and exports expire after 7 days.<br>**Acceptance:** retention periods of 30 and 7 days (source and API status). | S, C |
| SRS-NF-007 | Interoperability | Both API versions stay available | The older interface (v1) and the newer one (v2) must both keep working, with the differences documented in SRS-F-020.<br>**Acceptance:** both versions answer, with the documented differences. | C |
| SRS-NF-008 | Performance | Baselines are measured, not promised | Speed is measured for listing tasks (pages of 50, the maximum the server returns), creating tasks and moving cards on boards, with growing numbers of simulated users. Limits are set from these measurements and watched for regressions, because the test machine is shared and shared machines vary.<br>**Acceptance:** baseline measurements exist per environment and are tracked as regressions (p95 at most 1.5 times the baseline, error rate below 1 percent); no fixed service level. | P |
| SRS-NF-009 | Observability | The instance reports its version | Anyone can ask the running system which version it is and which features are enabled.<br>**Acceptance:** `GET /api/v1/info` is public and reports version and enabled features. | C |

## 5. Error handling
Error responses follow the catalog in `docs/requirements/error-code-catalog.md`. Tests assert the HTTP status and the Vikunja `code` together. v1 bodies are `{code, message}`; v2 bodies are `{code?, title, detail, status}`.

## 6. Traceability from business rules
| Business rule | Requirements |
|---|---|
| BR-01 | SRS-F-001, SRS-NF-001, SRS-NF-005 |
| BR-02 | SRS-F-002 |
| BR-03 | SRS-F-002 |
| BR-04 | SRS-F-003 |
| BR-05 | SRS-F-003.6 |
| BR-06 | SRS-F-004 |
| BR-07 | SRS-F-005 |
| BR-08 | SRS-F-006 |
| BR-09 | SRS-F-007 |
| BR-10 | SRS-F-008 |
| BR-11 | SRS-F-009 |
| BR-12 | SRS-F-010 |
| BR-13 | SRS-F-011 |
| BR-14 | SRS-F-012 |
| BR-15 | SRS-F-013 |
| BR-16 | SRS-F-014, SRS-NF-006 |
| BR-17 | SRS-F-015 |
| BR-18 | SRS-F-016 |
| BR-19 | SRS-F-017, SRS-NF-004 |
| BR-20 | SRS-F-018, SRS-NF-003 |
| BR-21 | SRS-F-019, SRS-NF-002 |
| (client contract) | SRS-F-020, SRS-NF-007, SRS-NF-009 |

## 7. Requirement summary
20 functional groups with 108 clauses and 9 non-functional requirements. By verification level: 82 clauses are verified at contract level only, 17 at integration level only, 3 by source reading only, and 6 combine levels (3 contract and integration, 1 contract and source, 2 integration and source). Clauses marked "should" (SRS-F-012.5, SRS-F-017.5, SRS-F-018.7) record known discrepancies and are the natural candidates for defect tickets when a test fails against them.
