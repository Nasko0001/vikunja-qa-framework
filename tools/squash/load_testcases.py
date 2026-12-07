"""Load the test cases of docs/test-design (and the smoke cases) into SquashTM and link them to the requirements they verify.

Source of truth: the test design documents. Per case the loader takes the identifier, title, priority, the
`Requirements:` clause list (the same list that build_trace.py uses), the preconditions and data text, and every table
of the case as steps (action and expected result). Requirements are linked at creation (`verified_requirements`), so
SquashTM shows the coverage of each requirement. Test cases are created in folders per level of the project "Vikunja QA".

Usage:  python load_testcases.py --dry-run     parse and print counts, create nothing
        python load_testcases.py               create the missing folders, test cases and coverage links (never creates a case twice)
        python load_testcases.py --update      rewrite name, description and steps of existing test cases (by reference)
Output: testcases-map.json (identifier to SquashTM ids, local to this instance, git-ignored)
"""
import glob, html, json, os, re, sys
import load_requirements as L

DESIGN = os.path.join(L.ROOT, "docs", "test-design")
MAP = os.path.join(L.HERE, "testcases-map.json")
IMPORTANCE = {"P1": "VERY_HIGH", "P2": "HIGH", "P3": "MEDIUM", "P4": "LOW"}
FOLDERS = {"SMK": "L0 Smoke", "CTR": "L1 Contract", "INT": "L2 Integration", "E2E": "L3 End to end", "PERF": "L3 Performance"}
SOURCE = {"SMK": "tests/smoke/smoke.test.ts", "CTR": "tests/contract/", "INT": "tests/integration/ and tests/serial/", "E2E": "e2e/tests/", "PERF": "perf/"}
CLAUSE = r"SRS-(?:F-\d{3}\.\d+|NF-\d{3})"
HEADING = re.compile(r"^(#{2,3}) (TC-[A-Z0-9]+-[A-Z0-9]+(?:-\d+)?) (.+)$")

SMOKE = {  # the smoke suite has no design document: the cases of QAP section 7, steps as implemented in tests/smoke/smoke.test.ts
    "TC-SMK-01": ("Instance reachable, version v2.8.0, sign-in works", "P1", ["SRS-F-018.1", "SRS-NF-009"],
                  [("GET /api/v1/info", "200, version v2.8.0, local authentication enabled"), ("Sign-in of user A (done once per run by the global setup)", "HTTP 200 and a token"), ("GET /user with the token", "200 and the user name of A")]),
    "TC-SMK-02": ("Project create, read, update, delete", "P1", ["SRS-F-014.1", "SRS-F-020.4"],
                  [("Create a project", "201 and the title"), ("Read, rename and list it", "200; the new title; the project is listed"), ("Delete it and read again", "delete 200, then 404")]),
    "TC-SMK-03": ("Task lifecycle: create, update, done, delete", "P1", ["SRS-F-010.2", "SRS-F-014.1"],
                  [("Create a task", "201; it is in the default bucket"), ("Update it as done with a complete v1 body", "200; done is true and the task is in the done bucket"), ("Delete it and read again", "delete 200, then 404 code 4040 or 4002")]),
    "TC-SMK-04": ("Share a project and read it as another user", "P1", ["SRS-F-002.1", "SRS-F-002.2"],
                  [("B reads the project of A before any share", "403"), ("Share at level 0", "201, permission 0"), ("B reads the project and lists its tasks; B creates a task", "200 and one task; create refused 403")]),
}


def cells(line):
    return [c.strip() for c in line.strip().strip("|").split("|")]


def parse_tables(lines):
    tables, i = [], 0
    while i < len(lines):
        if lines[i].startswith("|") and i + 1 < len(lines) and re.match(r"^\|[\s\-|:]+\|$", lines[i + 1]):
            header, rows, i = cells(lines[i]), [], i + 2
            while i < len(lines) and lines[i].startswith("|"):
                rows.append(cells(lines[i])); i += 1
            tables.append((header, rows))
        else:
            i += 1
    return tables


def steps_of(header, rows):
    """Rows of a table to (action, expected). Columns named Expected/Check are the result; others before them the action."""
    low = [h.lower() for h in header]
    skip = {i for i, h in enumerate(low) if h in ("#", "kind", "source", "sources", "step")}
    exp = [i for i, h in enumerate(low) if "expect" in h or h == "check"]
    out = []
    for row in rows:
        row = row + [""] * (len(header) - len(row))
        no = row[0] if low[0] == "#" else ""
        if exp:
            act_cols = [i for i in range(len(header)) if i not in skip and i < exp[0]]
            action = " | ".join(row[i] for i in act_cols if row[i])
            result = "; ".join((f"{header[i]}: " if len(exp) > 1 else "") + row[i] for i in exp)
        else:  # decision table without an expected column: first column is the action, the others the results
            cols = [i for i in range(len(header)) if i not in skip]
            action = row[cols[0]] + (f" ({header[cols[0]]})" if header[cols[0]].lower() not in ("clause", "operation by b") else "")
            result = "; ".join(f"{header[i]}: {row[i]}" for i in cols[1:] if row[i])
        out.append(((f"{no} " if no else "") + action, result or "see the design document"))
    return out


def parse_design():
    cases = {}
    for path in sorted(glob.glob(os.path.join(DESIGN, "*-suite.md"))):
        lines = open(path, encoding="utf-8").read().split("\n")
        current, level, body = None, 0, []
        def close():
            if current:
                cases[current["id"]]["body"] = body[:]
        for line in lines:
            m = HEADING.match(line)
            if m:
                close(); current = {"id": m.group(2)}; level = len(m.group(1)); body = []
                cases[m.group(2)] = {"title": m.group(3), "file": os.path.basename(path)}
                continue
            if current and re.match(r"^#{1,%d} " % level, line):  # a heading of the same or higher level ends the case
                close(); current = None; body = []
                continue
            if current: body.append(line)
        close()
    result = {}
    for tc, c in cases.items():
        body = c["body"]
        text = "\n".join(body)
        prio = re.search(r"Priority \**(P\d)", text)
        reqs = sorted(set(re.findall(CLAUSE, (re.search(r"Requirements: ([^\n]*)", text) or [None, ""])[1].split("Business rule")[0])))
        pre = re.search(r"(?:Preconditions|Data)[^:\n]*: ([^\n]+)", text)
        meta = [ln for ln in body if re.match(r"^(Preconditions|Data|Cost|Auth cost|Teardown|Not tested|Not executed)[^:]*:", ln)]
        steps = []
        for header, rows in parse_tables(body):
            steps += steps_of(header, rows)
        result[tc] = {"title": c["title"], "priority": prio.group(1) if prio else "P2", "reqs": reqs, "meta": meta, "steps": steps, "file": c["file"]}
    for tc, (title, prio, reqs, steps) in SMOKE.items():
        result[tc] = {"title": title, "priority": prio, "reqs": reqs, "meta": [], "steps": steps, "file": "QAP section 7 and tests/smoke/smoke.test.ts"}
    return result


def p(text):
    return L.rich(text)


def build(tc, c):
    level = tc.split("-")[1]
    paragraphs = [f"<p>{p(c['title'])}.</p>",
                  f"<p><strong>Verifies:</strong> {', '.join(c['reqs'])}.</p>",
                  f"<p><strong>Priority:</strong> {c['priority']}. <strong>Automated in:</strong> <code>{SOURCE[level]}</code>. <strong>Design:</strong> {html.escape(c['file'])}.</p>"]
    paragraphs += [f"<p>{p(m)}</p>" for m in c["meta"]]
    steps = [{"_type": "action-step", "action": f"<p>{p(a)}</p>", "expected_result": f"<p>{p(e)}</p>"} for a, e in c["steps"]]
    return paragraphs, steps


def main():
    cases = parse_design()
    reqmap = json.load(open(L.MAP_FILE, encoding="utf-8"))["requirements"]
    missing = sorted({(tc, r) for tc, c in cases.items() for r in c["reqs"] if r not in reqmap})
    assert not missing, f"requirements not in SquashTM: {missing}"
    no_steps = [tc for tc, c in cases.items() if not c["steps"]]
    print(f"parsed {len(cases)} test cases; steps {sum(len(c['steps']) for c in cases.values())}; links {sum(len(c['reqs']) for c in cases.values())}; no steps: {no_steps or 'none'}")
    if "--dry-run" in sys.argv:
        for tc in list(cases)[:2] + ["TC-INT-INH-01"]:
            c = cases[tc]; print(tc, c["priority"], c["reqs"], len(c["steps"]), "steps; first:", c["steps"][0])
        return
    assert not no_steps, f"cases without steps: {no_steps}"

    sq = L.Squash(L.read_env()["SQUASH_API_TOKEN"])
    pid = json.load(open(L.MAP_FILE, encoding="utf-8"))["project_id"]
    existing = {}
    st, lib = sq.call("GET", f"/projects/{pid}/test-cases-library/content?size=200")
    if st == 200:
        for item in lib.get("_embedded", {}).get("test-case-library-content", []):
            existing[item["name"]] = item
    state = json.load(open(MAP, encoding="utf-8")) if os.path.exists(MAP) else {"folders": {}, "cases": {}}

    for level, name in FOLDERS.items():
        if level in state["folders"]: continue
        st, f = sq.call("POST", "/test-case-folders", {"_type": "test-case-folder", "name": name, "parent": {"_type": "project", "id": pid}})
        assert st == 201, f"folder {name}: {st} {f}"
        state["folders"][level] = f["id"]

    for tc, c in cases.items():
        level = tc.split("-")[1]
        paragraphs, steps = build(tc, c)
        name = f"{tc} - {c['title']}"
        if tc in state["cases"] and "--update" not in sys.argv:
            continue  # already in SquashTM: never created twice
        if "--update" in sys.argv and tc in state["cases"]:
            body = {"_type": "test-case", "name": name, "description": "".join(paragraphs), "importance": IMPORTANCE[c["priority"]]}
            st, r = sq.call("PATCH", f"/test-cases/{state['cases'][tc]['id']}", body)
            assert st == 200, f"update {tc}: {st} {r}"
            continue
        body = {"_type": "test-case", "name": name, "reference": tc, "parent": {"_type": "test-case-folder", "id": state["folders"][level]},
                "importance": IMPORTANCE[c["priority"]], "status": "UNDER_REVIEW", "description": "".join(paragraphs),
                "prerequisite": "<p>" + p(next((m for m in c["meta"] if m.startswith("Preconditions")), "Smoke suite passed; the stack is running (docker compose).")) + "</p>",
                "steps": steps, "verified_requirements": [{"id": reqmap[r]["requirement_id"]} for r in c["reqs"]]}
        st, r = sq.call("POST", "/test-cases", body)
        assert st == 201, f"create {tc}: {st} {str(r)[:300]}"
        state["cases"][tc] = {"id": r["id"], "name": name}
        json.dump(state, open(MAP, "w", encoding="utf-8"), indent=1)
    json.dump(state, open(MAP, "w", encoding="utf-8"), indent=1)
    print(f"done: {len(state['cases'])} test cases in {len(state['folders'])} folders; map saved to {os.path.relpath(MAP, L.ROOT)}")


if __name__ == "__main__":
    main()
