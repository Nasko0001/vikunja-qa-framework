"""Push the results of a test run to SquashTM: one iteration per run, one execution per test case.

Chain (SquashTM REST API): campaign "Automated runs" -> iteration "<gate> <timestamp>" -> test plan item per test case ->
execution -> status and comment. Test cases are matched by their reference (the TC identifier), through
tools/squash/testcases-map.json. A test tagged with a known issue (`known-issue:D-nn`, for example D-06) is reported
as SUCCESS with the issue in the comment when it passed (the expected-failure test did what it should).

Usage:  python squash_results.py --gate G1            push the results found in allure-results
        python squash_results.py --gate G0 --dry-run  show what would be pushed
"""
import argparse, datetime, json, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "squash"))
import load_requirements as L  # noqa: E402  (SquashTM client and paths)
from common import load_results, plain, read_env  # noqa: E402

CAMPAIGN = "Automated runs"
STATUS = {"passed": "SUCCESS", "failed": "FAILURE", "broken": "FAILURE", "skipped": "BLOCKED"}
GATES = {"G0": "smoke and contract (pull request)", "G1": "integration (push to main)", "NIGHTLY": "end to end and performance", "FULL": "all levels (on demand)"}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--gate", default="FULL", choices=sorted(GATES))
    ap.add_argument("--results")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()
    results = load_results(args.results) if args.results else load_results()
    tmap = json.load(open(os.path.join(L.HERE, "testcases-map.json"), encoding="utf-8"))["cases"]
    unknown = sorted(set(results) - set(tmap))
    if unknown:
        print("results without a SquashTM test case (ignored):", unknown)
    todo = {tc: r for tc, r in results.items() if tc in tmap}
    counts = {}
    for r in todo.values(): counts[r["status"]] = counts.get(r["status"], 0) + 1
    print(f"results for {len(todo)} test cases: {counts}")
    if args.dry_run or not todo:
        return

    sq = L.Squash(read_env()["SQUASH_API_TOKEN"])
    pid = json.load(open(L.MAP_FILE, encoding="utf-8"))["project_id"]
    st, found = sq.call("GET", f"/campaigns?campaignName={CAMPAIGN.replace(' ', '+')}")
    campaigns = (found or {}).get("_embedded", {}).get("campaigns", []) if st == 200 and isinstance(found, dict) else []
    # the name search answers id, name and reference only (no project key); a campaign of this name is ours
    campaign = next((c for c in campaigns if c.get("name") == CAMPAIGN), None)
    if not campaign:
        st, campaign = sq.call("POST", "/campaigns", {"_type": "campaign", "name": CAMPAIGN, "reference": "AUTO", "status": "IN_PROGRESS",
                                                       "description": "<p>Executions pushed by tools/reporters/squash_results.py after each run.</p>",
                                                       "parent": {"_type": "project", "id": pid}})
        assert st == 201, f"campaign creation failed: {st} {campaign}"
    stamp = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    st, iteration = sq.call("POST", f"/campaigns/{campaign['id']}/iterations",
                            {"_type": "iteration", "name": f"{args.gate} {stamp}", "reference": args.gate, "status": "IN_PROGRESS",
                             "description": f"<p>{GATES[args.gate]}</p>", "parent": {"_type": "campaign", "id": campaign["id"]}})
    assert st == 201, f"iteration creation failed: {st} {iteration}"
    pushed = {}
    for tc, r in sorted(todo.items()):
        st, item = sq.call("POST", f"/iterations/{iteration['id']}/test-plan", {"_type": "test-plan-item", "test_case": {"_type": "test-case", "id": tmap[tc]["id"]}})
        assert st == 201, f"plan item {tc}: {st} {item}"
        st, ex = sq.call("POST", f"/test-plan-items/{item['id']}/executions")
        assert st == 201, f"execution {tc}: {st} {ex}"
        comment = f"<p>{r['layer']} run, {round((r['stop'] - r['start']) / 1000, 1)} s. Requirements: {', '.join(r['requirements'])}.</p>"
        if r["known"]: comment += f"<p>Known issue {r['known']}: the test asserts the expected behaviour and is reported apart.</p>"
        if r["status"] in ("failed", "broken"):
            comment += f"<p><strong>Failed step:</strong> {plain(r['failed_step'])}</p><pre>{plain(r['message'])}</pre>"
        st, done = sq.call("PATCH", f"/executions/{ex['id']}", {"_type": "execution", "execution_status": STATUS.get(r["status"], "BLOCKED"), "comment": comment})
        assert st == 200, f"status {tc}: {st} {done}"
        pushed[tc] = {"execution": ex["id"], "status": STATUS.get(r["status"], "BLOCKED")}
    out = os.path.join(L.HERE, "last-squash-run.json")
    json.dump({"iteration": iteration["id"], "gate": args.gate, "at": stamp, "executions": pushed}, open(out, "w", encoding="utf-8"), indent=1)
    print(f"iteration {iteration['id']} ({args.gate} {stamp}): {len(pushed)} executions pushed")


if __name__ == "__main__":
    main()
