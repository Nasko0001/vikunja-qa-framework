"""HTML of the report pages built by trace_report.py: the home page, the traceability matrix and the defects.

The home page opens on the quality gate verdict, then the traceability chain and the Allure summary, then the exit
criteria of the test strategy and a coverage map with one square per requirement. Both pages are static files with no dependency except the web fonts.
"""
import html
import re

REPO = "https://github.com/Nasko0001/vikunja-qa-framework"
STATES = {"passed": "Passing", "failed": "Failing", "untested": "Not run", "none": "No test yet"}
LEVELS = [("SMK", "Smoke", "The four core flows work"), ("CTR", "Contract", "API responses match the specification"),
          ("INT", "Integration", "Business rules, over several calls and users"), ("E2E", "End to end", "The web interface, on three browsers"),
          ("PERF", "Performance", "Listing and creation under load")]


def e(text):
    return html.escape(str(text), quote=True)


def prose(text):
    """A requirement description as paragraphs: the documents separate them with <br> and mark labels with **."""
    parts = [re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", e(p.strip())) for p in re.split(r"<br\s*/?>", text) if p.strip()]
    return "".join(f"<p>{p.replace(chr(96), '')}</p>" for p in parts)


CSS = """
:root{--paper:#f3f5f8;--surface:#fff;--ink:#101b2d;--muted:#52617a;--line:#d9dfe9;--link:#1c58cf;
  --pass:#168a5b;--pass-soft:#e0f3ea;--fail:#c6392b;--fail-soft:#fbe5e2;--gap:#b9c2d1;--gap-soft:#eaedf3}
@media (prefers-color-scheme:dark){:root{--paper:#0d1420;--surface:#151f30;--ink:#e8edf6;--muted:#9aa8bf;--line:#26334a;--link:#86adff;
  --pass:#38c285;--pass-soft:#123629;--fail:#ff7a6b;--fail-soft:#3d1c1b;--gap:#465571;--gap-soft:#1d293d}}
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;background:var(--paper);color:var(--ink);font:16px/1.55 "IBM Plex Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums}
a{color:var(--link);text-underline-offset:3px}
:focus-visible{outline:3px solid var(--link);outline-offset:2px;border-radius:3px}
.wrap{max-width:1120px;margin:0 auto;padding:0 24px}
h1,h2,h3{font-family:"Bricolage Grotesque","IBM Plex Sans",system-ui,sans-serif;line-height:1.12;margin:0;text-wrap:balance}
header.top{border-bottom:1px solid var(--line);background:var(--surface)}
header.top .wrap{display:flex;gap:8px 28px;align-items:center;flex-wrap:wrap;padding-top:14px;padding-bottom:14px}
.brand{font:700 18px "Bricolage Grotesque",system-ui,sans-serif;color:var(--ink);text-decoration:none;margin-right:auto}
header.top nav{display:flex;gap:22px;flex-wrap:wrap}
header.top nav a{color:var(--muted);text-decoration:none;font-weight:500;padding:2px 0;border-bottom:2px solid transparent}
header.top nav a:hover{color:var(--ink)}
header.top nav a[aria-current]{color:var(--ink);border-bottom-color:var(--link)}
footer{margin-top:72px;border-top:1px solid var(--line);color:var(--muted);font-size:14px}
footer .wrap{padding-top:20px;padding-bottom:32px}
.sq{display:inline-block;width:18px;height:18px;border-radius:4px;flex:none}
.sq.passed{background:var(--pass)}
.sq.failed{background:var(--fail)}
.sq.untested{border:2px solid var(--gap)}
.sq.none{background:repeating-linear-gradient(135deg,var(--gap) 0 2px,var(--gap-soft) 2px 5px)}
@media (max-width:480px){.wrap{padding:0 16px}header.top nav{gap:6px 14px;font-size:14.5px}}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}*{transition:none!important;animation:none!important}}
"""

HOME_CSS = """
.verdict{display:flex;gap:18px 28px;align-items:center;flex-wrap:wrap;padding-top:40px;padding-bottom:28px}
.stamp{display:flex;align-items:center;justify-content:center;width:76px;height:76px;border-radius:50%;flex:none;background:var(--gap-soft);color:var(--muted)}
.stamp.passed{background:var(--pass);color:var(--surface)}
.stamp.failed{background:var(--fail);color:var(--surface)}
.stamp svg{width:42px;height:42px;fill:none;stroke:currentColor;stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round}
.verdict h1{font-size:clamp(32px,4.8vw,50px);letter-spacing:-.02em}
.verdict p{margin:6px 0 0;color:var(--muted);max-width:70ch}
.panels{display:grid;grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:20px}
.panel{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:26px 28px;display:flex;flex-direction:column}
.panel h2{font-size:25px}
.panel>p{margin:6px 0 20px;color:var(--muted)}
.cta{margin-top:auto;align-self:stretch;text-align:center;background:var(--link);color:var(--surface);font-weight:600;text-decoration:none;border-radius:10px;padding:13px 18px}
.cta:hover{filter:brightness(1.1)}
.chain{list-style:none;margin:0 0 20px;padding:0}
.chain li{position:relative;display:grid;grid-template-columns:62px minmax(0,1fr);gap:14px;align-items:center;padding:9px 0}
.chain li+li::before{content:"";position:absolute;left:30px;top:-9px;height:18px;border-left:2px solid var(--link)}
.chain .count{font:700 22px "Bricolage Grotesque",system-ui,sans-serif;text-align:center;border:2px solid var(--link);border-radius:10px;padding:5px 0}
.chain b{display:block;font-weight:600}
.chain span.eg{display:block;font-size:14px;color:var(--muted);overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
.meter{display:flex;height:10px;border-radius:99px;overflow:hidden;background:var(--gap-soft);margin-bottom:8px}
.meter i{display:block}
.meter .passed{background:var(--pass)}
.meter .failed{background:var(--fail)}
.coverage{font-size:14px;color:var(--muted);margin:0 0 20px}
.run{display:flex;gap:24px;align-items:center;margin-bottom:20px;flex-wrap:wrap}
.donut{width:132px;height:132px;border-radius:50%;display:grid;place-items:center;flex:none}
.donut div{width:98px;height:98px;border-radius:50%;background:var(--surface);display:grid;place-content:center;text-align:center;line-height:1.2}
.donut b{font:700 28px "Bricolage Grotesque",system-ui,sans-serif}
.donut span{font-size:13px;color:var(--muted)}
.counts{list-style:none;margin:0;padding:0;display:grid;gap:7px}
.counts li{display:flex;gap:10px;align-items:center}
.counts .sq{width:13px;height:13px}
.levels{list-style:none;margin:0 0 22px;padding:0}
.levels li{display:grid;grid-template-columns:104px minmax(0,1fr) 46px;gap:12px;align-items:center;padding:7px 0;font-size:15px}
.levels .meter{margin:0}
.levels .num{text-align:right;color:var(--muted)}
section.block{margin-top:56px}
section.block>h2{font-size:27px;margin-bottom:6px}
section.block>p{color:var(--muted);margin:0 0 18px;max-width:70ch}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;min-width:560px;background:var(--surface);border:1px solid var(--line)}
th,td{text-align:left;padding:12px 16px;border-bottom:1px solid var(--line);vertical-align:top}
th{font-weight:500;color:var(--muted);font-size:14px;background:var(--gap-soft)}
.pill{display:inline-block;font-weight:600;font-size:14px;padding:2px 12px;border-radius:999px;white-space:nowrap;background:var(--gap-soft);color:var(--muted)}
.pill.passed{background:var(--pass-soft);color:var(--pass)}
.pill.failed{background:var(--fail-soft);color:var(--fail)}
.map{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:20px 28px}
.legend{display:flex;gap:18px;flex-wrap:wrap;font-size:14px;color:var(--muted);margin-bottom:14px}
.legend span{display:flex;gap:7px;align-items:center}
.legend .sq{width:13px;height:13px}
.groups{columns:2;column-gap:44px}
.group{break-inside:avoid;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 14px;padding:10px 0;border-top:1px solid var(--line)}
.group h3{font:500 15px "IBM Plex Sans",system-ui,sans-serif;line-height:1.4}
.group .n{font-size:14px;color:var(--muted);text-align:right}
.cells{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:5px}
.cells a{display:block;border-radius:4px;transition:transform .12s}
.cells a:hover{transform:scale(1.3)}
.cells .sq{display:block}
@media (max-width:860px){.panels{grid-template-columns:minmax(0,1fr)}.groups{columns:1}.panel,.map{padding:20px 16px}}
"""

MATRIX_CSS = """
.intro{padding-top:40px;padding-bottom:22px}
.intro h1{font-size:clamp(30px,4.4vw,44px);letter-spacing:-.015em}
.intro p{color:var(--muted);max-width:68ch;margin:12px 0 0}
.tools{position:sticky;top:0;z-index:2;background:var(--paper);border-bottom:1px solid var(--line);padding:12px 0}
.tools .wrap{display:flex;gap:12px;flex-wrap:wrap;align-items:center}
.filters{display:flex;flex-wrap:wrap;gap:8px}
.filters button{font:500 14px "IBM Plex Sans",system-ui,sans-serif;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:999px;padding:7px 14px;cursor:pointer;display:flex;gap:8px;align-items:center}
.filters button .sq{width:11px;height:11px;border-radius:3px}
.filters button[aria-pressed=true]{background:var(--ink);color:var(--paper);border-color:var(--ink)}
input[type=search]{margin-left:auto;font:15px "IBM Plex Sans",system-ui,sans-serif;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:9px;padding:8px 12px;width:300px;max-width:100%}
.grp{margin-top:34px}
.grp-head{display:flex;gap:6px 16px;align-items:baseline;flex-wrap:wrap;margin-bottom:10px}
.grp-head h2{font-size:21px}
.grp-head span{color:var(--muted);font-size:14px}
.grp-head .n{margin-left:auto}
.rows{background:var(--surface);border:1px solid var(--line);border-radius:12px;overflow:hidden}
details{border-top:1px solid var(--line);scroll-margin-top:130px}
summary,.cols{display:grid;grid-template-columns:104px 106px minmax(0,1fr) 250px 70px 12px;gap:6px 14px;align-items:center;padding:11px 18px}
summary{cursor:pointer;list-style:none}
.cols{background:var(--gap-soft);color:var(--muted);font-size:13.5px;font-weight:500;padding-top:8px;padding-bottom:8px}
.br{font-size:13.5px;color:var(--muted)}
.verd{justify-self:start;font-size:13px;font-weight:600;padding:1px 10px;border-radius:6px;background:var(--gap-soft);color:var(--muted);white-space:nowrap}
.verd.passed{background:var(--pass);color:var(--surface)}
.verd.failed{background:var(--fail);color:var(--surface)}
summary::-webkit-details-marker{display:none}
summary::after{content:"";width:7px;height:7px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg);transition:transform .15s}
details[open]>summary::after{transform:rotate(225deg)}
summary:hover{background:var(--gap-soft)}
details:target>summary{box-shadow:inset 4px 0 0 var(--link)}
.ref{font-weight:600;font-size:14px;white-space:nowrap}
.chips{display:flex;flex-wrap:wrap;gap:6px}
.chip{font-size:12.5px;font-weight:500;padding:1px 9px;border-radius:999px;background:var(--gap-soft);color:var(--muted);white-space:nowrap}
.chip.passed{background:var(--pass-soft);color:var(--pass)}
.chip.failed{background:var(--fail-soft);color:var(--fail)}
.body{padding:6px 18px 20px 142px;font-size:15px}
.body p{margin:0 0 14px;max-width:74ch}
.body dl{display:grid;grid-template-columns:130px minmax(0,1fr);gap:8px 16px;margin:0}
.body dt{color:var(--muted)}
.body dd{margin:0}
.empty{display:none;padding:40px 0;color:var(--muted)}
@media (max-width:860px){.cols{display:none}summary{grid-template-columns:minmax(0,1fr) auto 12px}summary .br{display:none}summary .ref{grid-column:1;grid-row:1}summary .verd{grid-column:2;grid-row:1}summary::after{grid-column:3;grid-row:1}summary .name,summary .chips{grid-column:1/-1}.body{padding-left:18px}.body dl{grid-template-columns:1fr;gap:2px}.body dd{margin-bottom:10px}input[type=search]{margin-left:0;width:100%}.tools{position:static}}
"""

MATRIX_JS = """
const rows=[...document.querySelectorAll('details')], groups=[...document.querySelectorAll('.grp')];
const buttons=[...document.querySelectorAll('.filters button')], search=document.getElementById('q');
let state='all';
function apply(){
  const q=search.value.trim().toLowerCase(); let shown=0;
  rows.forEach(r=>{const ok=(state==='all'||r.dataset.state===state)&&(!q||r.textContent.toLowerCase().includes(q)); r.hidden=!ok; if(ok)shown++;});
  groups.forEach(g=>g.hidden=![...g.querySelectorAll('details')].some(r=>!r.hidden));
  document.querySelector('.empty').style.display=shown?'none':'block';
}
buttons.forEach(b=>b.addEventListener('click',()=>{state=b.dataset.state;buttons.forEach(x=>x.setAttribute('aria-pressed',x===b));apply();}));
search.addEventListener('input',apply);
function openTarget(){const t=location.hash&&document.getElementById(decodeURIComponent(location.hash.slice(1)));if(t&&t.tagName==='DETAILS'){t.open=true;t.scrollIntoView();}}
addEventListener('hashchange',openTarget);openTarget();
"""


def page(title, current, css, body, script=""):
    def link(href, text):
        here = ' aria-current="page"' if href == current else ""
        return f'<a href="{href}"{here}>{text}</a>'
    return f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(title)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700&family=IBM+Plex+Sans:wght@400;500;600&display=swap" rel="stylesheet">
<style>{CSS}{css}</style></head><body>
<header class="top"><div class="wrap"><a class="brand" href="index.html">Vikunja QA framework</a>
<nav>{link("index.html", "Overview")}{link("traceability.html", "Traceability")}{link("allure/index.html", "Allure report")}{link("defects.html", "Defects")}<a href="{REPO}">GitHub</a></nav></div></header>
{body}
<footer><div class="wrap">Tests of Vikunja 2.8.0, an open-source task manager developed by its own authors. <a href="{REPO}">Source, documents and pipeline on GitHub</a></div></footer>
{f"<script>{script}</script>" if script else ""}
</body></html>"""


ICONS = {"passed": '<svg viewBox="0 0 24 24"><path d="M4 12.5l5 5L20 6.5"/></svg>', "failed": '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>',
         "": '<svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg>'}
# the groups the test strategy (QAP section 6) requires to pass before the framework baseline is released
HIGH_GROUPS = {f"SRS-F-{n:03d}" for n in (1, 2, 3, 4, 14, 18, 19, 20)}


def exit_criteria(model):
    """The exit criteria of the test strategy, each evaluated on the latest results: (name, rule, measured, state)."""
    def level(key):
        cases = [c for c in model["cases"] if c["id"].split("-")[1] == key]
        bad = [c for c in cases if c["status"] in ("failed", "broken")]
        good = [c for c in cases if c["status"] == "passed"]
        return cases, good, bad

    def state(cases, good, blocking):
        if blocking:
            return "failed"
        return "passed" if cases and len(good) == len(cases) else ""

    out = []
    for key, name, rule in (("SMK", "Smoke", "Every case passes, otherwise no-go"), ("CTR", "Contract", "No failure")):
        cases, good, bad = level(key)
        out.append((name, rule, f"{len(good)} of {len(cases)} passed", state(cases, good, bad)))
    cases, good, bad = level("INT")
    p1 = [c for c in bad if c["prio"] == "P1"]
    out.append(("Integration", "No failure on a P1 case", f"{len(good)} of {len(cases)} passed, {len(p1)} P1 failures",
                "failed" if p1 else "passed" if cases and len(good) + len(bad) == len(cases) else ""))
    cases, good, bad = level("E2E")
    ran = len(good) + len(bad)
    rate = 100 * len(good) // ran if ran else 0
    out.append(("End to end", "No P1 failure, pass rate of 90% or more", f"{rate}% pass rate" if ran else "Not run",
                "" if ran < len(cases) or not cases else "failed" if rate < 90 or any(c["prio"] == "P1" for c in bad) else "passed"))
    cases, good, bad = level("PERF")
    out.append(("Performance", "Errors below 1% and integrity checks exact", f"{len(good)} of {len(cases)} scenarios passed", state(cases, good, bad)))
    high = [r for r in model["rows"] if r["group"] in HIGH_GROUPS and r["ver"].strip() != "S"]
    ok = sum(r["state"] == "passed" for r in high)
    out.append(("High priority requirements", "Each one covered by a passing test", f"{ok} of {len(high)} passing",
                "failed" if any(r["state"] in ("failed", "none") for r in high) else "passed" if ok == len(high) else ""))
    return out


def home(model):
    rows, totals, cases = model["rows"], model["totals"], model["cases"]
    criteria = exit_criteria(model)
    met = sum(c[3] == "passed" for c in criteria)
    if any(c[3] == "failed" for c in criteria):
        gate, title = "failed", "Quality gate failed"
    elif met == len(criteria):
        gate, title = "passed", "Quality gate passed"
    else:
        gate, title = "", "Quality gate incomplete"

    good = sum(c["status"] == "passed" for c in cases)
    bad = sum(c["status"] in ("failed", "broken") for c in cases)
    other = len(cases) - good - bad
    pg, pb = 100 * good / len(cases), 100 * bad / len(cases)
    donut = f"background:conic-gradient(var(--pass) 0 {pg:.2f}%,var(--fail) {pg:.2f}% {pg + pb:.2f}%,var(--gap) {pg + pb:.2f}% 100%)"

    levels = []
    for key, name, _ in LEVELS:
        mine = [c for c in cases if c["id"].split("-")[1] == key]
        g = sum(c["status"] == "passed" for c in mine)
        f = sum(c["status"] in ("failed", "broken") for c in mine)
        levels.append(f'<li><span>{name}</span><span class="meter"><i class="passed" style="width:{100 * g / max(len(mine), 1):.1f}%"></i><i class="failed" style="width:{100 * f / max(len(mine), 1):.1f}%"></i></span><span class="num">{g}/{len(mine)}</span></li>')

    # one real requirement shown from end to end
    linked = [r for r in rows if r["cases"] and r["rules"]]
    eg = next((r for r in linked if r["ref"] == "SRS-F-002.3"), linked[0])
    tc = eg["cases"][-1]
    chain = [(model["rule_count"], "Business rules", f'{eg["rules"][-1]["ref"]}: {eg["rules"][-1]["title"]}'),
             (len(rows), "Requirements", f'{eg["ref"]}: {eg["title"]}'),
             (len(cases), "Test cases", f'{tc["id"]}: {tc["title"]}'),
             (good, "Test cases passed", f'{tc["id"]}: {tc["status"] or "not run"}')]
    chain_html = "".join(f'<li><span class="count">{n}</span><div><b>{label}</b><span class="eg" title="{e(x)}">{e(x)}</span></div></li>' for n, label, x in chain)

    table = "".join(f'<tr><td><b>{e(n)}</b></td><td>{e(rule)}</td><td>{e(measured)}</td><td><span class="pill {s}">{"Met" if s == "passed" else "Not met" if s == "failed" else "Not measured"}</span></td></tr>' for n, rule, measured, s in criteria)

    blocks = []
    for g in model["groups"]:
        mine = [r for r in rows if r["group"] == g["id"]]
        cells = "".join(f'<a href="traceability.html#{e(r["ref"])}" title="{e(r["ref"])}: {e(r["title"])} ({STATES[r["state"]].lower()})" aria-label="{e(r["ref"])}, {e(r["title"])}, {STATES[r["state"]].lower()}"><span class="sq {r["state"]}"></span></a>' for r in mine)
        passed = sum(r["state"] == "passed" for r in mine)
        blocks.append(f'<div class="group"><h3>{e(g["title"])}</h3><span class="n">{passed} of {len(mine)}</span><div class="cells">{cells}</div></div>')
    legend = "".join(f'<span><i class="sq {k}"></i>{v} ({totals[k]})</span>' for k, v in STATES.items() if totals[k] or k in ("passed", "failed", "none"))

    names = {"tc-perf-01": "Listing tasks under load", "tc-perf-02": "Creating tasks at the same time"}
    perf = "".join(f"<tr><td>{e(names.get(p['case'], p['case']))}</td><td>{p['requests']:,}</td><td>{p['rate']:.0f}</td><td>{p['error_rate'] * 100:.1f}%</td></tr>" for p in model["perf"])
    perf_block = f"""<section class="block"><h2>Performance reference</h2>
<p>Recorded on a developer machine. A later run is compared with these figures to catch a slowdown; they are not capacity limits.</p>
<div class="scroll"><table><thead><tr><th>Scenario</th><th>Requests</th><th>Requests per second</th><th>Errors</th></tr></thead><tbody>{perf}</tbody></table></div></section>""" if perf else ""

    kinds = [d["type"] for d in model["defects"]]
    found = ", ".join(f"{kinds.count(k)} {text}" for k, text in (("Defect", "confirmed defect"), ("Candidate", "candidate"), ("To verify", "to verify"), ("Documentation gap", "documentation gaps")))
    body = f"""<main class="wrap">
<div class="verdict"><span class="stamp {gate}">{ICONS[gate]}</span><div><h1>{title}</h1>
<p>{met} of {len(criteria)} exit criteria met on Vikunja 2.8.0, tested {e(model["updated"])}.</p></div></div>
<div class="panels">
<section class="panel"><h2>Traceability</h2><p>Every test leads back to a requirement and the business rule behind it.</p>
<ol class="chain">{chain_html}</ol>
<div class="meter"><i class="passed" style="width:{100 * totals["passed"] / len(rows):.1f}%"></i><i class="failed" style="width:{100 * totals["failed"] / len(rows):.1f}%"></i></div>
<p class="coverage">{totals["passed"]} of {len(rows)} requirements passing, {totals["failed"]} failing, {totals["none"]} without a test</p>
<a class="cta" href="traceability.html">Open the traceability matrix</a></section>
<section class="panel"><h2>Allure report</h2><p>Each test with its steps, and the evidence kept when one fails.</p>
<div class="run"><div class="donut" style="{donut}" role="img" aria-label="{good} of {len(cases)} test cases passed"><div><b>{100 * good // len(cases)}%</b><span>passed</span></div></div>
<ul class="counts"><li><i class="sq passed"></i>{good} passed</li><li><i class="sq failed"></i>{bad} failed</li><li><i class="sq untested"></i>{other} not run</li></ul></div>
<ul class="levels">{"".join(levels)}</ul>
<a class="cta" href="allure/index.html">Open the Allure report</a></section>
</div>
<section class="block"><h2>Exit criteria</h2><p>The conditions set in the test strategy before testing started, checked against the latest run.</p>
<div class="scroll"><table><thead><tr><th>Level</th><th>Criterion</th><th>Measured</th><th>Status</th></tr></thead><tbody>{table}</tbody></table></div></section>
<section class="block"><h2>Defects</h2><p>{found}. <a href="defects.html">Read the bug reports</a></p></section>
<section class="block"><h2>Requirement coverage</h2><p>One square per requirement. Select a square to open it in the matrix.</p>
<div class="map"><div class="legend">{legend}</div><div class="groups">{"".join(blocks)}</div></div></section>
{perf_block}
</main>"""
    return page("Vikunja QA framework: test results", "index.html", HOME_CSS, body)


def matrix(model):
    rows, totals = model["rows"], model["totals"]
    buttons = f'<button type="button" data-state="all" aria-pressed="true">All ({len(rows)})</button>' + "".join(
        f'<button type="button" data-state="{k}" aria-pressed="false"><i class="sq {k}"></i>{v} ({totals[k]})</button>'
        for k, v in STATES.items() if totals[k] or k in ("passed", "failed", "none"))
    sections = []
    for g in model["groups"]:
        mine = [r for r in rows if r["group"] == g["id"]]
        items = []
        for r in mine:
            chips = "".join(f'<span class="chip {c["status"] if c["status"] in ("passed", "failed") else "failed" if c["status"] == "broken" else ""}">{e(c["id"])}</span>' for c in r["cases"]) or '<span class="chip">no test yet</span>'
            tests = "<br>".join(f'{e(c["id"])}: {e(c["title"])} ({e(c["status"] or "not run")}{", known issue " + e(c["known"]) if c["known"] else ""})' for c in r["cases"]) or "None yet"
            rules = "<br>".join(f"{e(b['ref'])}: {e(b['title'])}" for b in r["rules"]) or "Client contract"
            defects = "<br>".join(f"<a href='defects.html#{e(d['id'])}'>{e(d['id'])}</a> ({e(d['status'].lower())}): {e(d['title'])}" for d in r["defects"])
            defect_row = f"<dt>Known defects</dt><dd>{defects}</dd>" if defects else ""
            brs = ", ".join(b["ref"] for b in r["rules"]) or "Contract"
            word = {"passed": "Pass", "failed": "Fail", "untested": "Not run", "none": "No test"}[r["state"]]
            items.append(f"""<details id="{e(r["ref"])}" data-state="{r["state"]}"><summary><span class="br">{e(brs)}</span><span class="ref">{e(r["ref"])}</span><span class="name">{e(r["title"])}</span><span class="chips">{chips}</span><span class="verd {r["state"]}">{word}</span></summary>
<div class="body">{prose(r["description"])}<dl><dt>Business rule</dt><dd>{rules}</dd><dt>Tests</dt><dd>{tests}</dd>{defect_row}</dl></div></details>""")
        passed = sum(r["state"] == "passed" for r in mine)
        sections.append(f'<section class="grp"><div class="grp-head"><h2>{e(g["title"])}</h2><span>{e(g["id"]) if g["id"] != "NF" else ""}</span><span class="n">{passed} of {len(mine)} passing</span></div><div class="rows"><div class="cols" aria-hidden="true"><span>Business rule</span><span>Requirement</span><span>Title</span><span>Test cases</span><span>Result</span></div>{"".join(items)}</div></section>')
    body = f"""<main><div class="wrap intro"><h1>Traceability matrix</h1>
<p>Each requirement with the business rule it comes from, the tests that check it and their latest result. Open a row to read the requirement. Updated {e(model["updated"])}.</p></div>
<div class="tools"><div class="wrap"><div class="filters" role="group" aria-label="Filter by result">{buttons}</div><input type="search" id="q" placeholder="Search a requirement, rule or test" aria-label="Search requirements"></div></div>
<div class="wrap">{"".join(sections)}<p class="empty">No requirement matches. Clear the search or choose another filter.</p></div></main>"""
    return page("Traceability matrix: Vikunja QA framework", "traceability.html", MATRIX_CSS, body, MATRIX_JS)


# order and plain meaning of the register's types
KINDS = [("Defect", "Confirmed defect", "The product behaves wrongly. Reproduced and explained."),
         ("Candidate", "Candidate", "Looks like a defect and was reproduced. Waiting for review."),
         ("To verify", "To verify", "Suspected. The evidence is not complete yet."),
         ("Documentation gap", "Documentation gap", "The product and its documentation disagree."),
         ("Withdrawn", "Withdrawn", "Investigated and found to be intended behaviour.")]

DEFECT_CSS = """
.intro{padding-top:40px;padding-bottom:22px}
.intro h1{font-size:clamp(30px,4.4vw,44px);letter-spacing:-.015em}
.intro p{color:var(--muted);max-width:68ch;margin:12px 0 0}
.tally{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin:0;padding:0;list-style:none}
.tally li{background:var(--surface);border:1px solid var(--line);border-top:5px solid var(--tone);border-radius:10px;padding:12px 16px}
.tally b{display:block;font:700 30px "Bricolage Grotesque",system-ui,sans-serif}
.tally span{font-size:14px;color:var(--muted)}
.k-Defect{--tone:var(--fail)}
.k-Candidate{--tone:#d9822b}
.k-To-verify{--tone:#c9a100}
.k-Documentation-gap{--tone:var(--link)}
.k-Withdrawn{--tone:var(--gap)}
.kind{margin-top:38px}
.kind h2{font-size:22px}
.kind>p{margin:4px 0 12px;color:var(--muted)}
.bug{background:var(--surface);border:1px solid var(--line);border-left:5px solid var(--tone);border-radius:10px;margin-bottom:10px;scroll-margin-top:16px}
.bug summary{display:grid;grid-template-columns:52px minmax(0,1fr) auto auto 12px;gap:6px 14px;align-items:center;padding:14px 18px;cursor:pointer;list-style:none}
.bug summary::-webkit-details-marker{display:none}
.bug summary::after{content:"";width:7px;height:7px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg)}
.bug[open] summary::after{transform:rotate(225deg)}
.bug .id{font-weight:600;font-size:14px}
.bug .title{font-weight:500}
.tag{font-size:13px;font-weight:600;padding:1px 10px;border-radius:6px;background:var(--gap-soft);color:var(--muted);white-space:nowrap}
.report{border-top:1px solid var(--line);padding:18px 20px 20px 84px;font-size:15px}
.report h3{font:600 15px "IBM Plex Sans",system-ui,sans-serif;margin:18px 0 6px}
.report p{margin:0;max-width:76ch}
.report ol{margin:0;padding-left:20px;max-width:76ch}
.report li{margin-bottom:4px}
.compare{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px}
.compare div{border-radius:8px;padding:12px 14px;background:var(--pass-soft)}
.compare div+div{background:var(--fail-soft)}
.compare b{display:block;margin-bottom:4px}
.report dl{display:grid;grid-template-columns:130px minmax(0,1fr);gap:8px 16px;margin:20px 0 0;padding-top:14px;border-top:1px solid var(--line)}
.report dt{color:var(--muted)}
.report dd{margin:0}
code{font-size:.9em;background:var(--gap-soft);border-radius:4px;padding:1px 5px;overflow-wrap:anywhere}
@media (max-width:760px){.tally{grid-template-columns:repeat(2,minmax(0,1fr))}.bug summary{grid-template-columns:minmax(0,1fr) auto 12px}.bug .title{grid-column:1/-1;grid-row:2}.bug .tag.sev{grid-column:2;grid-row:1}.bug .tag.state{display:none}.bug summary::after{grid-column:3;grid-row:1}.report{padding-left:18px}.compare,.report dl{grid-template-columns:1fr}}
"""

DEFECT_JS = """
function openTarget(){const t=location.hash&&document.getElementById(location.hash.slice(1));if(t&&t.tagName==='DETAILS'){t.open=true;t.scrollIntoView();}}
addEventListener('hashchange',openTarget);openTarget();
"""


def rich(text):
    """Register text with its code spans, and each requirement identifier linked to its row of the matrix."""
    out = re.sub(r"`([^`]+)`", r"<code>\1</code>", e(text))
    return re.sub(r"(SRS-(?:F-\d{3}\.\d+|NF-\d{3}))", r'<a href="traceability.html#\1">\1</a>', out)


def steps(text):
    """Split "1. do this. 2. then that." into its steps, in order."""
    rest, parts, n = re.sub(r"^1\.\s*", "", text), [], 2
    while f" {n}. " in rest:
        head, rest = rest.split(f" {n}. ", 1)
        parts.append(head)
        n += 1
    return "".join(f"<li>{rich(p)}</li>" for p in parts + [rest])


def defects(model):
    found = model["defects"]
    tally = "".join(f'<li class="k-{k.replace(" ", "-")}"><b>{sum(d["type"] == k for d in found)}</b><span>{label}</span></li>' for k, label, _ in KINDS)
    sections, first = [], True
    for kind, label, meaning in KINDS:
        mine = [d for d in found if d["type"] == kind]
        if not mine:
            continue
        cards = []
        for d in mine:
            f = d["fields"]
            parts = []
            if f.get("Description") or f.get("Reason"):
                parts.append(f'<p>{rich(f.get("Description") or f["Reason"])}</p>')
            expected = next((v for k, v in f.items() if k.startswith("Expected")), "")
            if expected and f.get("Actual"):
                parts.append(f'<div class="compare"><div><b>Expected</b>{rich(expected)}</div><div><b>Actual</b>{rich(f["Actual"])}</div></div>')
            if f.get("Reproduction"):
                parts.append(f'<h3>Steps to reproduce</h3><ol>{steps(f["Reproduction"])}</ol>')
            facts = "".join(f"<dt>{name}</dt><dd>{rich(f[key])}</dd>" for key, name in (("Requirement", "Requirement"), ("Area", "Area"), ("Impact", "Impact"), ("Cause", "Cause"), ("Found by", "Found by"), ("Next action", "Next step")) if f.get(key))
            sev = f'<span class="tag sev">{e(d["sev"])}</span>' if d["sev"] != "n/a" else "<span></span>"
            cards.append(f'<details class="bug k-{kind.replace(" ", "-")}" id="{d["id"]}"{" open" if first else ""}><summary><span class="id">{d["id"]}</span><span class="title">{rich(d["title"]).replace("<code>", "").replace("</code>", "")}</span>{sev}<span class="tag state">{e(d["status"])}</span></summary><div class="report">{"".join(parts)}<dl>{facts}</dl></div></details>')
            first = False
        sections.append(f'<section class="kind"><h2>{label}{"s" if len(mine) > 1 and kind in ("Defect", "Documentation gap", "Candidate") else ""}</h2><p>{meaning}</p>{"".join(cards)}</section>')
    body = f"""<main class="wrap"><div class="intro"><h1>Defects</h1>
<p>What testing found in Vikunja 2.8.0. Severity runs from P1 (blocking) to P4 (cosmetic or documentation). <a href="{REPO}/blob/main/docs/defects/DEFECT-REGISTER.md">Read the full register</a></p></div>
<ul class="tally">{tally}</ul>
{"".join(sections)}</main>"""
    return page("Defects: Vikunja QA framework", "defects.html", DEFECT_CSS, body, DEFECT_JS)
