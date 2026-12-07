"""Generate the traceability matrix (QAP section 9) and the landing page of the reports server.

Chain shown for every requirement: business rule -> requirement -> test cases -> latest result -> defects.
Inputs:  docs/requirements (BRD, SRS, LINKS), docs/test-design (cases and their clauses), the Allure results of the
         last run, docs/defects/DEFECT-REGISTER.md (identifiers and status).
Output:  reports/traceability.html and reports/index.html (served by the reports container).
Usage:   python trace_report.py
"""
import datetime, html, json, os, re, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "squash"))
import build_trace as T  # noqa: E402
import load_requirements as L  # noqa: E402
from common import ROOT, load_results  # noqa: E402

REPORTS = os.path.join(ROOT, "reports")
COLOR = {"passed": "ok", "failed": "bad", "broken": "bad", "skipped": "warn", "none": "none", "untested": "none"}


def defect_register():
    text = open(os.path.join(ROOT, "docs", "defects", "DEFECT-REGISTER.md"), encoding="utf-8").read()
    out = {}
    for m in re.finditer(r"^\| (D-\d\d) \| ([^|]+) \| (P\d|n/a) \| ([^|]+) \| ([^|]+) \| ([^|]+) \|$", text, re.M):
        out[m.group(1)] = {"type": m.group(2).strip(), "sev": m.group(3), "status": m.group(4).strip(), "title": m.group(5).strip()}
    return out


def main():
    groups, clauses, nfs, rules = L.parse()
    cases = {**T.cases_from_smoke(), **T.cases_from_design()}
    results = load_results()
    defects = defect_register()
    info = {c["ref"]: {"title": c["title"], "group": c["group"], "desc": c["description"]} for c in clauses}
    info.update({n["ref"]: {"title": n["title"], "group": "NF", "desc": n["description"]} for n in nfs})
    brs_of_group = {}
    for g, v in groups.items():
        for br in re.findall(r"BR-\d\d", v["brs"]): brs_of_group.setdefault(g, []).append(br)
    for n in ("SRS-NF-001", "SRS-NF-005"): brs_of_group.setdefault(n, []).append("BR-01")
    for n, br in (("SRS-NF-006", "BR-16"), ("SRS-NF-004", "BR-19"), ("SRS-NF-003", "BR-20"), ("SRS-NF-002", "BR-21")): brs_of_group.setdefault(n, []).append(br)
    cited = {}
    for c in clauses:
        for d in re.findall(r"D-\d\d", c["description"]): cited.setdefault(c["ref"], []).append(d)

    rows, totals = [], {"passed": 0, "failed": 0, "none": 0}
    for ref, i in info.items():
        tcs = sorted(tc for tc, c in cases.items() if ref in c["reqs"])
        states = [results[tc]["status"] if tc in results else "untested" for tc in tcs]
        if not tcs: state = "none"
        elif any(s in ("failed", "broken") for s in states): state = "failed"
        elif all(s == "passed" for s in states): state = "passed"
        else: state = "untested"
        totals["passed" if state == "passed" else "failed" if state == "failed" else "none"] += 1
        brs = brs_of_group.get(ref) or brs_of_group.get(i["group"], [])
        cells = []
        for tc in tcs:
            r = results.get(tc)
            st = r["status"] if r else "untested"
            known = f" <span class='tag'>{html.escape(r['known'])}</span>" if r and r["known"] else ""
            cells.append(f"<span class='pill {COLOR.get(st, 'none')}'>{html.escape(tc)}: {st}</span>{known}")
        defs = " ".join(f"<span class='tag' title='{html.escape(defects.get(d, {}).get('title', ''))}'>{d} {html.escape(defects.get(d, {}).get('status', ''))}</span>" for d in cited.get(ref, []))
        rows.append((ref, i["title"], ", ".join(brs) or "client contract", state, "".join(cells) or "<span class='pill none'>no test case</span>", defs, i["group"]))

    now = datetime.datetime.now().strftime("%Y-%m-%d %H:%M")
    ran = len(results)
    body = "".join(f"<tr class='{r[3]}'><td><b>{html.escape(r[0])}</b></td><td>{html.escape(r[1])}</td><td>{html.escape(r[2])}</td><td>{r[4]}</td><td>{r[5]}</td></tr>" for r in rows)
    page = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Traceability matrix</title><style>
:root{{--bg:#fff;--fg:#1d2433;--mut:#5b6478;--line:#e3e6ee;--ok:#1f8a4c;--bad:#c4332b;--warn:#b7791f;--none:#8a93a6;--card:#f6f8fb}}
@media (prefers-color-scheme:dark){{:root:not([data-theme=light]){{--bg:#12151c;--fg:#e8ebf3;--mut:#a1a9bc;--line:#262c3a;--card:#1a1f2b}}}}
body{{margin:0;padding:24px 16px;background:var(--bg);color:var(--fg);font:15px/1.5 system-ui,sans-serif}}main{{max-width:1180px;margin:auto}}
h1{{font-size:24px;margin:0 0 4px}}p.m{{color:var(--mut);margin:0 0 16px}}.cards{{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:12px 16px;min-width:140px}}.card b{{font-size:22px;display:block}}
table{{border-collapse:collapse;width:100%;font-size:13.5px}}th,td{{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}}th{{position:sticky;top:0;background:var(--bg)}}
.pill{{display:inline-block;padding:1px 8px;border-radius:999px;font-size:12px;margin:1px 4px 1px 0;border:1px solid currentColor}}.ok{{color:var(--ok)}}.bad{{color:var(--bad)}}.warn{{color:var(--warn)}}.none{{color:var(--none)}}
.tag{{display:inline-block;background:var(--card);border:1px solid var(--line);border-radius:6px;padding:0 6px;font-size:12px}}tr.none td:nth-child(4){{opacity:.9}}
input{{padding:6px 10px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--fg);width:260px;max-width:100%}}
</style></head><body><main>
<h1>Traceability matrix</h1><p class="m">Business rule to requirement to test case to latest result to defect. Generated {now} from the documents, the test design and the Allure results of the last run ({ran} test cases with a result).</p>
<div class="cards"><div class="card"><b>{len(rows)}</b>requirements</div><div class="card"><b class="ok">{totals['passed']}</b>covered, all passed</div><div class="card"><b class="bad">{totals['failed']}</b>with a failing test</div><div class="card"><b class="none">{totals['none']}</b>without a test case (backlog) or not run</div></div>
<p><input id="q" placeholder="Filter by id, title, rule or test case"></p>
<table id="t"><thead><tr><th>Requirement</th><th>Title</th><th>Business rule</th><th>Test cases and latest result</th><th>Defects</th></tr></thead><tbody>{body}</tbody></table>
<script>document.getElementById('q').addEventListener('input',e=>{{const v=e.target.value.toLowerCase();document.querySelectorAll('#t tbody tr').forEach(r=>r.style.display=r.textContent.toLowerCase().includes(v)?'':'none')}})</script>
</main></body></html>"""
    os.makedirs(REPORTS, exist_ok=True)
    open(os.path.join(REPORTS, "traceability.html"), "w", encoding="utf-8").write(page)

    perf = []
    for f in sorted(os.listdir(os.path.join(ROOT, "perf", "baselines"))) if os.path.isdir(os.path.join(ROOT, "perf", "baselines")) else []:
        d = json.load(open(os.path.join(ROOT, "perf", "baselines", f), encoding="utf-8"))
        perf.append(f"<li><b>{html.escape(d['case'])}</b> ({html.escape(d['environment'])}, {html.escape(d['profile'])}): {d['requests']} requests, {round(d['rate'], 1)} req/s, error rate {round(d['error_rate'] * 100, 2)} percent</li>")
    index = f"""<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Vikunja QA reports</title>
<style>:root{{--bg:#fff;--fg:#1d2433;--mut:#5b6478;--card:#f6f8fb;--line:#e3e6ee;--ac:#2563eb}}@media (prefers-color-scheme:dark){{:root:not([data-theme=light]){{--bg:#12151c;--fg:#e8ebf3;--mut:#a1a9bc;--card:#1a1f2b;--line:#262c3a;--ac:#7aa2ff}}}}
body{{margin:0;padding:32px 16px;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,sans-serif}}main{{max-width:760px;margin:auto}}a{{color:var(--ac)}}
.c{{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 18px;margin:12px 0}}h1{{margin:0 0 4px}}p{{color:var(--mut);margin:0}}</style></head><body><main>
<h1>Vikunja QA framework: reports</h1><p>Vikunja v2.8.0. Updated {now}.</p>
<div class="c"><a href="allure/index.html"><b>Allure report</b></a><p>Results of every level: smoke, contract, integration, end to end, performance; steps, evidence, history.</p></div>
<div class="c"><a href="traceability.html"><b>Traceability matrix</b></a><p>Business rule, requirement, test case, latest result, defect.</p></div>
<div class="c"><b>Performance baselines</b><ul>{''.join(perf) or '<li>none recorded</li>'}</ul></div>
</main></body></html>"""
    open(os.path.join(REPORTS, "index.html"), "w", encoding="utf-8").write(index)
    print(f"traceability matrix: {len(rows)} requirements | passed {totals['passed']} | failing {totals['failed']} | without result or test {totals['none']} | written to reports/")


if __name__ == "__main__":
    main()
