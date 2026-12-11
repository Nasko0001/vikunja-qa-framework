# Vikunja QA framework

[![Main](https://github.com/Nasko0001/vikunja-qa-framework/actions/workflows/main.yml/badge.svg)](https://github.com/Nasko0001/vikunja-qa-framework/actions/workflows/main.yml)
[![Nightly](https://github.com/Nasko0001/vikunja-qa-framework/actions/workflows/nightly.yml/badge.svg)](https://github.com/Nasko0001/vikunja-qa-framework/actions/workflows/nightly.yml)

**[Open the latest test report](https://nasko0001.github.io/vikunja-qa-framework/)**: results of last night's run, with the traceability matrix.

A complete test project for [Vikunja](https://vikunja.io) 2.8.0, an open-source task manager: from exploring the application, through written requirements and test design, to automated tests that run every night. Every test traces back to a requirement, and every requirement to a business rule.

## At a glance

| | |
|---|---|
| Test cases | 30: 4 smoke, 4 contract, 17 integration, 3 end to end, 2 performance |
| Requirements | 21 business rules, 108 functional clauses, 9 non-functional requirements |
| Coverage | 81 of 108 functional clauses and 7 of 9 non-functional requirements have a test |
| Browsers | Chromium, Firefox, WebKit |
| Pipeline | Pull request, push to `main`, nightly |

## What testing showed

Behaviour that is easy to miss, each one checked by a test:

| Behaviour | Why it matters | Test |
|---|---|---|
| In API v1, updating a task **erases every field you do not send**. In v2, `PATCH` changes only what you send. | A client that treats the v1 update as partial loses descriptions, dates and assignees without any error. | `TC-CTR-04` |
| A project shared with **admin** rights can be **deleted** by that person, not only by the owner. | "Admin" is close to ownership; share it with care. | `TC-INT-SHR-01` |
| Access flows down to sub-projects, and **the nearest grant wins**: read access on a sub-project overrides write access inherited from its parent. | Permissions cannot be read from the parent alone. | `TC-INT-INH-01` |
| Two separate protections against password guessing: the **11th sign-in attempt within a minute** from one address is refused, and an account **locks after 10 consecutive failures**. | Both are needed, and both shape how tests may sign in. | `TC-INT-AUT-02`, `TC-INT-AUT-03` |
| The work-in-progress limit of a Kanban column is enforced **by the server**, not only by the interface. | The limit also holds for scripts and integrations. | `TC-INT-KAN-03` |

## How it fits together

```mermaid
flowchart LR
    E[Exploratory testing] --> BR[Business rules<br/>BRD]
    BR --> SRS[Requirements<br/>SRS]
    SRS --> TD[Test design]
    TD --> T[Automated tests]
    T --> R[Allure report and<br/>traceability matrix]
    R --> SQ[SquashTM<br/>test management]
    R --> M[MantisBT<br/>defect tracking]
```

## Test levels

| Level | What it checks | Tool | Runs |
|---|---|---|---|
| Smoke | The four core flows work at all | Jest, TypeScript | every pull request, push and night |
| Contract | API responses match the published specification | Jest, Zod | every pull request, push and night |
| Integration | Business rules over several calls and users | Jest | every push and night |
| Security limits | Account lock and sign-in rate limit | Jest | every night |
| End to end | The web interface, on three browsers | Playwright, page objects | every night |
| Performance | Listing and concurrent creation, with data integrity | k6 | every night |

There are no unit tests: Vikunja is a third-party application, tested from the outside.

## Documents

| Document | Content |
|---|---|
| [Exploratory testing](docs/exploratory-testing/findings.md) | What was learned about the application, with the [scenario report](docs/exploratory-testing/scenario-report.md) |
| [Business requirements](docs/requirements/BRD.md) | What Vikunja must do for its users, and the risks |
| [Software requirements](docs/requirements/SRS.md) | Verifiable requirements, with their [links](docs/requirements/LINKS.md) and [error codes](docs/requirements/error-code-catalog.md) |
| [Test strategy](docs/requirements/QAP.md) | Objectives, levels, entry and exit criteria, defect rules |
| [Test design](docs/test-design/README.md) | Every test case, step by step, and the [coverage matrix](docs/test-design/coverage-matrix.md) |
| [Pipeline design](docs/pipeline/pipeline-design.md) | What runs when, what blocks, the flaky test rule |
| [Defect register](docs/defects/DEFECT-REGISTER.md) | Defects and documentation gaps |

## Run it

You need Docker, Node.js 26, Python 3 and, for the performance tests, [k6](https://k6.io) 2.

**1. Configure.** Copy `infra/.env.example` to `infra/.env` and replace every `change-me` with your own value. The stack refuses to start otherwise. `SQUASH_JWT_SECRET` must be a long base64 string (`openssl rand -base64 64`, on one line). To run only Vikunja, set `COMPOSE_PROFILES=sut`.

**2. Start.**
```bash
cd infra
docker compose --env-file .env up -d
cd ..
```

**3. Install and create the two test users.**
```bash
npm ci --prefix tests
npm ci --prefix e2e
node tools/bootstrap/create-test-users.mjs --env-file infra/.env
```

**4. Test.**
```bash
npm test --prefix tests                  # API tests, about 7 minutes
cd e2e && npx playwright install && npm test && cd ..   # browser tests
node perf/run.mjs tc-perf-01 sanity      # performance
```

**5. Read the results.**
```bash
npm run report --prefix tests
python tools/reporters/trace_report.py
```
Open http://localhost:5050 when the full stack is running, or the files in `reports/` through any web server.

Keep the repository outside hidden folders (names starting with a dot): Jest does not find tests there.

## Test management and defect tracking (optional)

The full stack also starts SquashTM (http://localhost:8091/squash) and MantisBT (http://localhost:8989).

1. Sign in to each, change the default password, and create an API token. In MantisBT, first run the web installer and create a project named `Vikunja QA` with the categories `Functional` and `Performance`.
2. Put the tokens in `infra/.env` as `SQUASH_API_TOKEN` and `MANTIS_API_TOKEN`.
3. Load and report:
```bash
python tools/squash/load_requirements.py       # requirements, from the documents
python tools/squash/load_testcases.py          # test cases, linked to requirements
python tools/reporters/squash_results.py       # results of the last run
python tools/reporters/mantis_issues.py        # tickets for failed high-priority tests
```

## What this does not prove

- It tests **one version**, 2.8.0. A newer Vikunja may behave differently.
- **27 functional clauses and 2 non-functional requirements have no test yet.** Webhooks, CalDAV, two-factor sign-in, attachments and external sign-in are out of scope.
- The requirements were **written from the application's behaviour and documentation**, not received from its authors. A passing test means the behaviour is as recorded, not that the authors intended it.
- Performance figures are **regression references** for one machine, not capacity guarantees.
- Playwright's WebKit is close to Safari, but it is not Safari.

## Repository layout

| Folder | Content |
|---|---|
| `tests/` | Smoke, contract, integration and security limit tests |
| `e2e/` | Browser tests and page objects |
| `perf/` | k6 cases and baselines |
| `tools/` | Test user setup, SquashTM loaders, reporters |
| `infra/` | Docker Compose stack |
| `docs/` | Requirements, test design and defect register |
| `.github/` | Pipeline workflows |

Vikunja is developed by its own authors and licensed separately; this repository contains only the tests and their documents.
