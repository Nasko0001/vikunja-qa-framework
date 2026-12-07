"""Shared helpers of the reporters: environment, and the Allure results written by Jest and Playwright.

Both test runners write one `*-result.json` per test to <repository>/allure-results. A test carries its test case
identifier in the label `testCaseId` (helpers/trace.ts and e2e/support.ts), its priority as a tag (P1 to P4) and a known
issue as the tag `known-issue:D-nn`.
"""
import glob, json, os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
RESULTS = os.path.join(ROOT, "allure-results")
SEVERITY_ORDER = {"failed": 3, "broken": 3, "skipped": 1, "passed": 0}


def read_env():
    env = {}
    for line in open(os.path.join(ROOT, "infra", ".env"), encoding="utf-8").read().replace("\r", "").split("\n"):
        if "=" in line and not line.strip().startswith("#"):
            k, v = line.split("=", 1); env[k.strip()] = v.strip().strip('"').strip("'")
    return env


def load_results(folder=RESULTS):
    """One entry per test case identifier. When a case has several results (retries, a re-run of one file) the latest wins."""
    latest = {}
    for path in glob.glob(os.path.join(folder, "*-result.json")):
        r = json.load(open(path, encoding="utf-8"))
        labels = {}
        for l in r.get("labels", []):
            labels.setdefault(l["name"], []).append(l["value"])
        tc = (labels.get("testCaseId") or [None])[0]
        if not tc or not tc.startswith("TC-"):
            continue
        tags = labels.get("tag", [])
        entry = {
            "tc": tc, "name": r.get("name", ""), "status": r.get("status", "unknown"), "start": r.get("start", 0), "stop": r.get("stop", 0),
            "message": (r.get("statusDetails") or {}).get("message", ""), "trace": (r.get("statusDetails") or {}).get("trace", ""),
            "priority": next((t for t in tags if t in ("P1", "P2", "P3", "P4")), "P3"),
            "known": next((t.split(":", 1)[1] for t in tags if t.startswith("known-issue:")), None),
            "requirements": sorted(set(labels.get("requirement", []))), "rules": sorted(set(labels.get("epic", []))),
            "layer": (labels.get("layer") or [""])[0], "behaviour": (labels.get("behaviour") or [""])[0],
            "steps": [s.get("name", "") for s in r.get("steps", [])], "failed_step": next((s.get("name") for s in r.get("steps", []) if s.get("status") in ("failed", "broken")), None),
            "attachments": [a.get("source") for a in r.get("attachments", [])],
        }
        if tc not in latest or entry["start"] > latest[tc]["start"]:
            latest[tc] = entry
    return latest


def plain(text, limit=1500):
    """Escape and shorten a message for HTML comments."""
    import html
    return html.escape((text or "")[:limit])
