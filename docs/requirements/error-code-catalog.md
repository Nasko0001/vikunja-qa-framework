# Error code catalog (observed, Vikunja v2.8.0)

Vikunja answers errors with a Vikunja-specific numeric `code` plus a message. API v1 body: `{code, message}`. API v2 body (RFC 9457 style): `{code, title, detail, status}` (validation failures: `{title: 'Unprocessable Entity', detail: 'validation failed', status: 422}` without a Vikunja code). All entries below were observed on the running instance; tests should assert **HTTP status and code together**.

| Code | HTTP | Message (observed) | Where seen |
|---|---|---|---|
| 0 | 403 | Forbidden / You don't have the permission to see this | Foreign read, update, delete (groups 1, 2) |
| 1 | 403 | You're not allowed to do this. | Link-share listing without admin; move under foreign parent |
| 11 | 401 | missing, malformed, expired or otherwise invalid token provided | No/invalid/expired/revoked/out-of-scope token |
| 1004 | 400 | Please specify a username and a password. | Login with missing fields |
| 1005 | 404 | The user does not exist. | Assign unknown user |
| 1011 | 403 | Wrong username or password. | Bad login; export request with wrong password |
| 1040 | 412 | This account is locked due to too many failed login attempts. You can reset your password to unlock it. | Login after repeated failures |
| 2002 | 412 | Invalid Data | Validation (v1): registration, project title, bucket limit |
| 3001 | 404 | This project does not exist. | Missing project / parent |
| 3006 | 404 | The project share does not exist. | Deleted link share hash |
| 3010 | 412 | This project cannot be a child of itself. | Self parent |
| 3011 | 412 | This project cannot have a cyclic relationship to a parent project. | Cyclic parent |
| 3013 | 412 | This project cannot be archived because it is the default project of a user. | Archive Inbox |
| 3018 | 404 | This project is in the trash. Restore it first. | Access to a deleted project's descendants |
| 4001 | 400 | You must provide at least a task title. | Empty task title (v1) |
| 4002 | 404 | This task does not exist | Missing task |
| 4007 | 400 | The task relation is invalid. | Invalid relation kind |
| 4008 | 409 | The task relation already exists. | Duplicate relation |
| 4010 | 400 | You cannot relate a task with itself | Self relation |
| 4021 | 400 | This user is already assigned to that task. | Duplicate assignee |
| 4023 | 409 | This task relation would create a cycle. | Cyclic relation |
| 4040 | 404 | This task is in the trash. | Read a deleted task |
| 7003 | 403 | This user does not have access to the project. | Task list or assign without access |
| 10003 | 412 | You cannot remove the last bucket on this project view. | Delete last bucket |
| 10004 | 412 | You cannot add the task to this bucket as it already exceeded the limit of tasks it can hold. | WIP limit |
| 13001 | 412 | This link share requires a password for authentication, but none was provided. | Link auth without password |
| 13002 | 403 | The provided link share password is invalid. | Link auth wrong password |
| 13003 | 400 | The provided link share token is invalid. | Link token after share deletion |
| 14002 | 400 | The permission of group <name> is invalid. | Token with unknown permission group |
| 14005 | 412 | Migration already running: csv | Second upload while running |
| 14012 | 400 | The provided file does not contain any data. | Empty CSV |
| 14016 | 400 | The import configuration could not be parsed. Please make sure it is a valid JSON object. | Invalid import config |
| 16005 | 401 | No refresh token provided. | Token refresh without cookie |

Other statuses worth knowing: **201** on create, 200 on update and delete (v1), **204** on delete (v2), **405** on unsupported verbs (link share edit, vikunja-file migrate by POST), **429** with `Retry-After` and `X-Ratelimit-*` headers on the per-IP login limit.

Message without a stable code: `No configuration provided` (400, CSV migrate without config).
