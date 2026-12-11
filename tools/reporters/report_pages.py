"""HTML of the two report pages built by trace_report.py: the home page and the traceability matrix.

The home page is built around the coverage map: one square per requirement, grouped as in the SRS, coloured by the
latest result and linking to its row in the matrix. Both pages are static files with no dependency except the web fonts.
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
.hero{padding-top:56px;padding-bottom:36px}
.hero h1{font-size:clamp(34px,5.6vw,60px);font-weight:700;letter-spacing:-.02em;max-width:17ch}
.hero p{font-size:19px;color:var(--muted);max-width:60ch;margin:18px 0 0}
.map{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:26px 28px}
.map-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px 24px;flex-wrap:wrap;margin-bottom:18px}
.map h2{font-size:22px}
.legend{display:flex;gap:18px;flex-wrap:wrap;font-size:14px;color:var(--muted)}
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
section.block{margin-top:60px}
section.block>h2{font-size:27px;margin-bottom:6px}
section.block>p{color:var(--muted);margin:0 0 18px;max-width:66ch}
.levels{list-style:none;margin:0;padding:0;border-top:2px solid var(--ink)}
.levels li{display:grid;grid-template-columns:170px minmax(0,1fr) auto;gap:4px 20px;align-items:center;padding:15px 0;border-bottom:1px solid var(--line)}
.levels b{font:600 18px "Bricolage Grotesque",system-ui,sans-serif}
.levels span{color:var(--muted)}
.result{font-weight:600;padding:3px 12px;border-radius:999px;white-space:nowrap;background:var(--gap-soft);color:var(--muted)}
span.result.passed{background:var(--pass-soft);color:var(--pass)}
span.result.failed{background:var(--fail-soft);color:var(--fail)}
.doors{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:60px}
.door{display:block;text-decoration:none;color:var(--ink);background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:24px 26px;transition:border-color .15s}
.door:hover{border-color:var(--link)}
.door h2{font-size:23px;color:var(--link);margin-bottom:8px}
.door p{margin:0;color:var(--muted)}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;min-width:520px}
th,td{text-align:left;padding:11px 16px 11px 0;border-bottom:1px solid var(--line)}
th{font-weight:500;color:var(--muted);font-size:14px;border-bottom:2px solid var(--ink)}
@media (max-width:760px){.groups{columns:1}.doors{grid-template-columns:1fr}.levels li{grid-template-columns:minmax(0,1fr) auto}.levels span.what{grid-column:1/-1;grid-row:2}.map{padding:20px 16px}}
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
details:first-child{border-top:0}
summary{display:grid;grid-template-columns:18px 112px minmax(0,1fr) minmax(0,auto) 12px;gap:6px 16px;align-items:center;padding:12px 18px;cursor:pointer;list-style:none}
summary::-webkit-details-marker{display:none}
summary::after{content:"";width:7px;height:7px;border-right:2px solid var(--muted);border-bottom:2px solid var(--muted);transform:rotate(45deg);transition:transform .15s}
details[open]>summary::after{transform:rotate(225deg)}
summary:hover{background:var(--gap-soft)}
details:target>summary{box-shadow:inset 4px 0 0 var(--link)}
.ref{font-weight:600;font-size:14px;white-space:nowrap}
.chips{display:flex;flex-wrap:wrap;gap:6px;justify-content:flex-end}
.chip{font-size:12.5px;font-weight:500;padding:1px 9px;border-radius:999px;background:var(--gap-soft);color:var(--muted);white-space:nowrap}
.chip.passed{background:var(--pass-soft);color:var(--pass)}
.chip.failed{background:var(--fail-soft);color:var(--fail)}
.body{padding:4px 18px 20px 164px;font-size:15px}
.body p{margin:0 0 14px;max-width:74ch}
.body dl{display:grid;grid-template-columns:130px minmax(0,1fr);gap:8px 16px;margin:0}
.body dt{color:var(--muted)}
.body dd{margin:0}
.empty{display:none;padding:40px 0;color:var(--muted)}
@media (max-width:760px){summary{grid-template-columns:18px minmax(0,1fr) 12px}summary .name{grid-column:2;grid-row:2}summary .chips{grid-column:2;grid-row:3;justify-content:flex-start}summary::after{grid-column:3;grid-row:1}.body{padding-left:18px}.body dl{grid-template-columns:1fr;gap:2px}.body dd{margin-bottom:10px}input[type=search]{margin-left:0;width:100%}.tools{position:static}}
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
<nav>{link("index.html", "Overview")}{link("traceability.html", "Traceability")}{link("allure/index.html", "Allure report")}<a href="{REPO}">GitHub</a></nav></div></header>
{body}
<footer><div class="wrap">Tests of Vikunja 2.8.0, an open-source task manager developed by its own authors. <a href="{REPO}">Source, documents and pipeline on GitHub</a></div></footer>
{f"<script>{script}</script>" if script else ""}
</body></html>"""


def headline(totals, total):
    if totals["failed"]:
        n = totals["failed"]
        return f"{n} requirement{'s are' if n > 1 else ' is'} failing"
    return f"{totals['passed']} of {total} requirements pass their tests"


def home(model):
    rows, totals = model["rows"], model["totals"]
    rest = []
    if not totals["failed"]:
        rest.append("None are failing.")
    else:
        rest.append(f"{totals['passed']} of {len(rows)} pass.")
    if totals["none"]:
        rest.append(f"{totals['none']} have no test yet.")
    if totals["untested"]:
        rest.append(f"{totals['untested']} were not part of this run.")

    blocks = []
    for g in model["groups"]:
        mine = [r for r in rows if r["group"] == g["id"]]
        cells = "".join(f'<a href="traceability.html#{e(r["ref"])}" title="{e(r["ref"])}: {e(r["title"])} ({STATES[r["state"]].lower()})" aria-label="{e(r["ref"])}, {e(r["title"])}, {STATES[r["state"]].lower()}"><span class="sq {r["state"]}"></span></a>' for r in mine)
        passed = sum(r["state"] == "passed" for r in mine)
        blocks.append(f'<div class="group"><h3>{e(g["title"])}</h3><span class="n">{passed} of {len(mine)}</span><div class="cells">{cells}</div></div>')
    legend = "".join(f'<span><i class="sq {k}"></i>{v} ({totals[k]})</span>' for k, v in STATES.items() if totals[k] or k in ("passed", "failed", "none"))

    levels = []
    for key, name, what in LEVELS:
        cases = [c for c in model["cases"] if c["id"].split("-")[1] == key]
        ran = [c for c in cases if c["status"]]
        bad = sum(c["status"] in ("failed", "broken") for c in ran)
        good = sum(c["status"] == "passed" for c in ran)
        if bad:
            cls, text = "failed", f"{bad} failed"
        elif ran and good == len(cases):
            cls, text = "passed", f"{good} of {len(cases)} passed"
        elif ran:
            cls, text = "", f"{good} of {len(cases)} passed"
        else:
            cls, text = "", "Not part of this run"
        levels.append(f'<li><b>{name}</b><span class="what">{what}</span><span class="result {cls}">{text}</span></li>')

    names = {"tc-perf-01": "Listing tasks under load", "tc-perf-02": "Creating tasks at the same time"}
    perf = "".join(f"<tr><td>{e(names.get(p['case'], p['case']))}</td><td>{p['requests']:,}</td><td>{p['rate']:.0f}</td><td>{p['error_rate'] * 100:.1f}%</td></tr>" for p in model["perf"])
    perf_block = f"""<section class="block"><h2>Performance reference</h2>
<p>Recorded on a developer machine. A later run is compared with these figures to catch a slowdown; they are not capacity limits.</p>
<div class="scroll"><table><thead><tr><th>Scenario</th><th>Requests</th><th>Requests per second</th><th>Errors</th></tr></thead><tbody>{perf}</tbody></table></div></section>""" if perf else ""

    body = f"""<main class="wrap">
<div class="hero"><h1>{headline(totals, len(rows))}</h1>
<p>{" ".join(rest)} Automated tests of the task manager Vikunja 2.8.0, last updated {e(model["updated"])}.</p></div>
<section class="map" aria-label="Coverage map"><div class="map-head"><h2>Every requirement, one square</h2><div class="legend">{legend}</div></div>
<div class="groups">{"".join(blocks)}</div></section>
<section class="block"><h2>Latest run</h2><p>{len([c for c in model["cases"] if c["status"]])} of {len(model["cases"])} test cases have a result.</p><ul class="levels">{"".join(levels)}</ul></section>
<div class="doors">
<a class="door" href="traceability.html"><h2>Traceability matrix</h2><p>Follow any requirement from its business rule to the tests that check it and their result.</p></a>
<a class="door" href="allure/index.html"><h2>Allure report</h2><p>Open any test to read its steps, and the screenshots and traces kept when one fails.</p></a>
</div>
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
            defects = "<br>".join(f"{e(d['id'])} ({e(d['status'].lower())}): {e(d['title'])}" for d in r["defects"])
            defect_row = f"<dt>Known defects</dt><dd>{defects}</dd>" if defects else ""
            items.append(f"""<details id="{e(r["ref"])}" data-state="{r["state"]}"><summary><span class="sq {r["state"]}" role="img" aria-label="{STATES[r["state"]]}"></span><span class="ref">{e(r["ref"])}</span><span class="name">{e(r["title"])}</span><span class="chips">{chips}</span></summary>
<div class="body">{prose(r["description"])}<dl><dt>Business rule</dt><dd>{rules}</dd><dt>Tests</dt><dd>{tests}</dd>{defect_row}</dl></div></details>""")
        passed = sum(r["state"] == "passed" for r in mine)
        sections.append(f'<section class="grp"><div class="grp-head"><h2>{e(g["title"])}</h2><span>{e(g["id"]) if g["id"] != "NF" else ""}</span><span class="n">{passed} of {len(mine)} passing</span></div><div class="rows">{"".join(items)}</div></section>')
    body = f"""<main><div class="wrap intro"><h1>Traceability matrix</h1>
<p>Each requirement with the business rule it comes from, the tests that check it and their latest result. Open a row to read the requirement. Updated {e(model["updated"])}.</p></div>
<div class="tools"><div class="wrap"><div class="filters" role="group" aria-label="Filter by result">{buttons}</div><input type="search" id="q" placeholder="Search a requirement, rule or test" aria-label="Search requirements"></div></div>
<div class="wrap">{"".join(sections)}<p class="empty">No requirement matches. Clear the search or choose another filter.</p></div></main>"""
    return page("Traceability matrix: Vikunja QA framework", "traceability.html", MATRIX_CSS, body, MATRIX_JS)
