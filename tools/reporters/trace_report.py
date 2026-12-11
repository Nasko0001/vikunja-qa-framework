"""Generate the traceability matrix (QAP section 9) and the landing page of the reports server.

Chain shown for every requirement: business rule -> requirement -> test cases -> latest result -> defects.
Inputs:  docs/requirements (BRD, SRS, LINKS), docs/test-design (cases and their clauses), the Allure results of the
         last run, docs/defects/DEFECT-REGISTER.md (identifiers and status).
Output:  reports/traceability.html and reports/index.html (served by the reports container).
Usage:   python trace_report.py
"""
import datetime, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "squash"))
import build_trace as T  # noqa: E402
import load_requirements as L  # noqa: E402
import report_pages as P  # noqa: E402
from common import ROOT, load_results  # noqa: E402

REPORTS = os.path.join(ROOT, "reports")


def defect_register():
    text = open(os.path.join(ROOT, "docs", "defects", "DEFECT-REGISTER.md"), encoding="utf-8").read()
    out = {}
    for m in re.finditer(r"^\| (D-\d\d) \| ([^|]+) \| (P\d|n/a) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$", text, re.M):
        out[m.group(1)] = {"type": m.group(2).strip(), "sev": m.group(3), "status": m.group(4).strip(), "title": m.group(5).strip()}
    return out


def defect_entries():
    """Every entry of the register with its summary line and the fields of its detail table."""
    summary = defect_register()
    with open(os.path.join(ROOT, "docs", "defects", "DEFECT-REGISTER.md"), encoding="utf-8") as fh:
        text = fh.read()
    out = []
    for m in re.finditer(r"^### (D-\d\d) .*?\n(.*?)(?=^##|\Z)", text, re.M | re.S):
        if m.group(1) in summary:
            fields = {k.strip(): v.strip() for k, v in re.findall(r"^\| ([^|\n]+?) \| (.*) \|$", m.group(2), re.M)}
            out.append({"id": m.group(1), **summary[m.group(1)], "fields": fields})
    return sorted(out, key=lambda d: d["id"])


def build_model(results):
    """Everything the two pages show: requirement rows with their state, test cases with their latest result."""
    groups, clauses, nfs, rules = L.parse()
    cases = {**T.cases_from_smoke(), **T.cases_from_design()}
    defects = defect_register()
    rule_title = {r["ref"]: r["title"] for r in rules}

    def case(tc):
        r = results.get(tc)
        return {"id": tc, "title": cases[tc]["title"], "prio": cases[tc].get("prio", ""), "status": r["status"] if r else "", "known": r["known"] if r else None}

    brs_of_group = {g: re.findall(r"BR-\d\d", v["brs"]) for g, v in groups.items()}
    nf_rules = {"SRS-NF-001": ["BR-01"], "SRS-NF-005": ["BR-01"], "SRS-NF-006": ["BR-16"], "SRS-NF-004": ["BR-19"], "SRS-NF-003": ["BR-20"], "SRS-NF-002": ["BR-21"]}

    rows = []
    for item in clauses + nfs:
        ref, group = item["ref"], item.get("group", "NF")
        linked = [case(tc) for tc in sorted(cases) if ref in cases[tc]["reqs"]]
        statuses = [c["status"] for c in linked]
        if not linked:
            state = "none"
        elif any(s in ("failed", "broken") for s in statuses):
            state = "failed"
        elif all(s == "passed" for s in statuses):
            state = "passed"
        else:
            state = "untested"
        brs = brs_of_group.get(group) or nf_rules.get(ref, [])
        cited = sorted(set(re.findall(r"D-\d\d", item["description"])))
        rows.append({"ref": ref, "ver": item.get("ver", ""), "group": group, "title": item["title"], "description": item["description"], "state": state, "cases": linked,
                     "rules": [{"ref": b, "title": rule_title.get(b, "")} for b in brs],
                     "defects": [{"id": d, "status": defects.get(d, {}).get("status", ""), "title": defects.get(d, {}).get("title", "")} for d in cited]})

    stamps = [r["stop"] for r in results.values() if r.get("stop")]
    when = datetime.datetime.fromtimestamp(max(stamps) / 1000, datetime.timezone.utc) if stamps else datetime.datetime.now(datetime.timezone.utc)

    perf = []
    folder = os.path.join(ROOT, "perf", "baselines")
    for name in sorted(os.listdir(folder)) if os.path.isdir(folder) else []:
        with open(os.path.join(folder, name), encoding="utf-8") as fh:
            perf.append(json.load(fh))

    return {"rows": rows,
            "rule_count": len(rules),
            "defects": defect_entries(),
            "groups": [{"id": g, "title": v["title"]} for g, v in groups.items()] + [{"id": "NF", "title": "Non-functional requirements"}],
            "cases": [case(tc) for tc in sorted(cases)],
            "totals": {s: sum(r["state"] == s for r in rows) for s in P.STATES},
            "perf": [p for p in perf if p["environment"] == "local"],
            "updated": when.strftime("%d %B %Y at %H:%M UTC").lstrip("0")}


def main():
    model = build_model(load_results())
    os.makedirs(REPORTS, exist_ok=True)
    for name, content in (("index.html", P.home(model)), ("traceability.html", P.matrix(model)), ("defects.html", P.defects(model))):
        with open(os.path.join(REPORTS, name), "w", encoding="utf-8") as fh:
            fh.write(content)
    t = model["totals"]
    print(f"traceability matrix: {len(model['rows'])} requirements | passed {t['passed']} | failing {t['failed']} | without result or test {t['untested'] + t['none']} | written to reports/")


if __name__ == "__main__":
    main()
