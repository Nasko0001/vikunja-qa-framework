"""Open MantisBT tickets for failures of P1 and P2 tests (QAP section 8) and avoid duplicates.

A failed test of priority P1 or P2 opens an issue in the project "Vikunja QA": summary "[P1] TC-... failed: ...", the
failed step, the message, the clauses and business rules, how to rerun. When an open issue for the same test case
exists, a note is added to it instead (the same failure is not ticketed twice). Failures of tests tagged with a known
issue (`known-issue:D-nn`) and failures of P3 and P4 tests never open tickets automatically: they are logged by hand.

Usage:  python mantis_issues.py               open or update tickets for the failures in allure-results
        python mantis_issues.py --dry-run     show what would be done
        python mantis_issues.py --results DIR other results folder
"""
import argparse, json, os, sys, urllib.error, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import load_results, read_env  # noqa: E402

PROJECT = "Vikunja QA"
SEVERITY = {"P1": "block", "P2": "major", "P3": "minor", "P4": "trivial"}
PRIORITY = {"P1": "urgent", "P2": "high", "P3": "normal", "P4": "low"}
RERUN = {"smoke": "npm run test:g0", "contract": "npm run test:g0", "integration": "npm run test:g1", "e2e": "cd e2e && npx playwright test", "performance": "node perf/run.mjs <case> load"}
CLOSED = {"resolved", "closed"}


class Mantis:
    def __init__(self, env):
        self.base = f"http://localhost:{env.get('MANTIS_PORT', '8090')}/api/rest"
        self.token = env["MANTIS_API_TOKEN"]

    def call(self, method, path, body=None):
        req = urllib.request.Request(self.base + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                     headers={"Authorization": self.token, "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=30) as r:
                raw = r.read().decode()
                return r.status, json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            raw = e.read().decode()
            try: return e.code, json.loads(raw)
            except Exception: return e.code, raw[:300]


def open_issues(m, project_id):
    found, page = [], 1
    while True:
        st, d = m.call("GET", f"/issues?project_id={project_id}&page_size=50&page={page}")
        issues = (d or {}).get("issues", []) if st == 200 and isinstance(d, dict) else []
        found += issues
        if len(issues) < 50: return [i for i in found if i.get("status", {}).get("name") not in CLOSED]
        page += 1


def describe(r):
    return (f"Test case {r['tc']} ({r['name']}) failed.\n\nFailed step: {r['failed_step'] or '(not recorded)'}\n\nMessage:\n{(r['message'] or '')[:1800]}\n\n"
            f"Requirements: {', '.join(r['requirements']) or 'n/a'}\nBusiness rules: {', '.join(r['rules']) or 'n/a'}\nLevel: {r['layer']}\n"
            f"Rerun: {RERUN.get(r['layer'], 'see the test design')}\nEvidence: Allure result of the run (attachments: {', '.join(r['attachments']) or 'none'}).")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--results"); ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    results = load_results(args.results) if args.results else load_results()
    failures = [r for r in results.values() if r["status"] in ("failed", "broken")]
    ticket = [r for r in failures if r["priority"] in ("P1", "P2") and not r["known"]]
    print(f"{len(results)} results, {len(failures)} failed, {len(ticket)} need a ticket "
          f"({len([r for r in failures if r['known']])} known issues and {len([r for r in failures if r['priority'] in ('P3', 'P4') and not r['known']])} low-priority failures are logged by hand)")
    if not ticket or args.dry_run:
        for r in ticket: print("  would ticket:", r["priority"], r["tc"], "-", (r["message"] or "")[:90].replace("\n", " "))
        return

    m = Mantis(read_env())
    st, d = m.call("GET", "/projects")
    project = next((p for p in (d or {}).get("projects", []) if p["name"] == PROJECT), None)
    assert project, f"Mantis project '{PROJECT}' not found"
    existing = open_issues(m, project["id"])
    for r in ticket:
        prefix = f"[{r['priority']}] {r['tc']}"
        same = next((i for i in existing if i["summary"].startswith(prefix)), None)
        if same:
            st, n = m.call("POST", f"/issues/{same['id']}/notes", {"text": f"Failed again.\n\n{describe(r)}", "view_state": {"name": "public"}})
            print(f"  {r['tc']}: note added to issue {same['id']} ({st})")
            continue
        body = {"summary": f"{prefix} failed: {(r['failed_step'] or r['name'])[:90]}", "description": describe(r),
                "category": {"name": "Performance" if r["layer"] == "performance" else "Functional"}, "project": {"id": project["id"]},
                "severity": {"name": SEVERITY[r["priority"]]}, "priority": {"name": PRIORITY[r["priority"]]},
                "steps_to_reproduce": f"1. Start the stack (docker compose in infra).\n2. {RERUN.get(r['layer'], 'run the test')}\n3. Run test case {r['tc']}.",
                "additional_information": f"Allure labels: requirement {', '.join(r['requirements'])}."}
        st, d = m.call("POST", "/issues", body)
        assert st == 201, f"issue for {r['tc']}: {st} {d}"
        print(f"  {r['tc']}: issue {d['issue']['id']} opened")


if __name__ == "__main__":
    main()
