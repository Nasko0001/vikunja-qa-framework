"""Load the requirements of docs/requirements (BRD and SRS) into SquashTM through its REST API.

Structure created in the project "Vikunja QA":
  01_Business_Rules                      one requirement per BR-nn            (from BRD.md)
  02_Functional_Requirements/<SRS-F-nnn> one requirement per clause           (from SRS.md)
  03_Non_Functional_Requirements         one requirement per SRS-NF-nnn       (from SRS.md)

The documents hold, for every requirement, a short title and a plain-language description (ending with the exact
acceptance criterion). The same title becomes the SquashTM name ("<id> - <title>") and the description becomes the
SquashTM description. The reference of each requirement is its document identifier (BR-01, SRS-F-002.3, SRS-NF-001),
so test cases can be linked by reference later.

Usage:  python load_requirements.py --dry-run     parse and print what would be created
        python load_requirements.py               create everything (refuses on a project that already has requirements)
        python load_requirements.py --update      rewrite name and description of the existing requirements, matched by reference
The SquashTM token is read from infra/.env (SQUASH_API_TOKEN) and is never printed.
"""
import html, json, os, re, sys, urllib.error, urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
BASE = os.environ.get("SQUASH_URL", "http://localhost:8091/squash").rstrip("/") + "/api/rest/latest"
PROJECT_NAME = "Vikunja QA"
MAP_FILE = os.path.join(HERE, "requirements-map.json")
CRIT = {"H": "CRITICAL", "M": "MAJOR", "L": "MINOR"}
RANK = {"H": 3, "M": 2, "L": 1}
LEVELS = {"C": "contract test (the API is called directly)", "I": "integration test (several steps, several users)",
          "E": "end-to-end test (in the browser)", "S": "confirmed by reading the source code", "P": "performance measurement"}
MAX_TITLE = 60


def read_env():
    env = {}
    path = os.path.join(ROOT, "infra", ".env")
    for line in open(path, encoding="utf-8").read().replace("\r", "").split("\n"):
        if "=" in line and not line.strip().startswith("#"):
            k, v = line.split("=", 1); env[k.strip()] = v.strip().strip('"').strip("'")
    return env


# ------------------------------------------------------------------ parsing of the documents
def cells(line):
    return [c.strip() for c in line.strip().strip("|").split("|")]


def split_detail(cell):
    """A description cell is 'plain text<br>**Acceptance:** exact criterion' (SRS) or '...<br>**Rule:** original wording' (BRD)."""
    m = re.match(r"^(.*?)<br>\*\*(Acceptance|Rule):\*\* (.*)$", cell)
    assert m, f"description without Acceptance or Rule part: {cell[:70]}"
    return m.group(1), m.group(3)


def rich(text):
    """Inline markdown of the documents to HTML for SquashTM."""
    text = html.escape(text)
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", text)
    return re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", text)


def levels_in_words(ver):
    return "; ".join(LEVELS[v.strip()] for v in ver.split(",") if v.strip() in LEVELS)


def paragraphs(*parts):
    return "".join("<p>" + part + "</p>" for part in parts)


def parse():
    srs = open(os.path.join(ROOT, "docs", "requirements", "SRS.md"), encoding="utf-8").read().split("\n")
    brd = open(os.path.join(ROOT, "docs", "requirements", "BRD.md"), encoding="utf-8").read().split("\n")

    groups, clauses, nfs, group = {}, [], [], None
    for line in srs:
        m = re.match(r"^### (SRS-F-\d{3}) (.+) \((?:(BR-[^;]*); )?priority ([HML])\)$", line)
        if m:
            group = m.group(1)
            groups[group] = {"title": m.group(2), "brs": m.group(3) or "", "priority": m.group(4)}
            continue
        if re.match(r"^\| SRS-F-\d{3}\.\d+ \| ", line) and group:
            c = cells(line)
            assert len(c) == 4, f"unexpected column count in: {line[:80]}"
            clauses.append({"ref": c[0], "group": c[0].split(".")[0], "title": c[1], "description": c[2], "ver": c[3]})
            continue
        if re.match(r"^\| SRS-NF-\d{3} \| ", line):
            c = cells(line)
            assert len(c) == 5, f"unexpected column count in: {line[:80]}"
            nfs.append({"ref": c[0], "category": c[1], "title": c[2], "description": c[3], "ver": c[4]})

    # SRS section 6: business rule to requirement groups
    br_to_srs = {}
    for line in srs:
        m = re.match(r"^\| (BR-\d{2}) \| (.+) \|$", line)
        if m: br_to_srs[m.group(1)] = re.findall(r"SRS-F-\d{3}", m.group(2))

    rules = []
    for line in brd:
        if re.match(r"^\| BR-\d{2} \| BP-", line):
            c = cells(line)
            assert len(c) == 6, f"unexpected column count in: {line[:80]}"
            prio = max((groups[g]["priority"] for g in br_to_srs.get(c[0], []) if g in groups), key=lambda p: RANK[p], default="M")
            rules.append({"ref": c[0], "process": c[1], "title": c[2], "description": c[3], "evidence": c[4], "status": c[5],
                          "priority": prio, "srs": ", ".join(br_to_srs.get(c[0], []))})
    return groups, clauses, nfs, rules


def build_plan():
    groups, clauses, nfs, rules = parse()
    plan = {"folders": ["01_Business_Rules", "02_Functional_Requirements", "03_Non_Functional_Requirements"],
            "subfolders": {g: f"{g} {v['title']}" for g, v in groups.items()}, "requirements": []}
    for r in rules:
        plain, precise = split_detail(r["description"])
        plan["requirements"].append({
            "ref": r["ref"], "folder": "01_Business_Rules", "title": r["title"], "name": f"{r['ref']} - {r['title']}",
            "category": "CAT_BUSINESS", "criticality": CRIT[r["priority"]],
            "description": paragraphs(
                rich(plain),
                f"<strong>Rule (exact wording):</strong> {rich(precise)}",
                f"<strong>Business process:</strong> {r['process']}. <strong>Evidence:</strong> {r['evidence']}. "
                f"<strong>Status:</strong> {html.escape(r['status'])}. <strong>Verified through:</strong> {r['srs']}.")})
    for c in clauses:
        g = groups[c["group"]]
        plain, precise = split_detail(c["description"])
        plan["requirements"].append({
            "ref": c["ref"], "folder": "02_Functional_Requirements", "subfolder": c["group"], "title": c["title"],
            "name": f"{c['ref']} - {c['title']}", "category": "CAT_FUNCTIONAL", "criticality": CRIT[g["priority"]],
            "description": paragraphs(
                rich(plain),
                f"<strong>Acceptance (what a test checks):</strong> {rich(precise)}",
                f"<strong>Group:</strong> {c['group']} {html.escape(g['title'])}. "
                f"<strong>Business rules:</strong> {g['brs'] or 'none (client contract)'}. "
                f"<strong>Verified by:</strong> {levels_in_words(c['ver'])}.")})
    nf_prio = {"SRS-NF-001": "H", "SRS-NF-002": "H", "SRS-NF-003": "H", "SRS-NF-004": "H", "SRS-NF-008": "L", "SRS-NF-009": "L"}
    for n in nfs:
        plain, precise = split_detail(n["description"])
        plan["requirements"].append({
            "ref": n["ref"], "folder": "03_Non_Functional_Requirements", "title": n["title"],
            "name": f"{n['ref']} - {n['title']}", "category": "CAT_NON_FUNCTIONAL", "criticality": CRIT[nf_prio.get(n["ref"], "M")],
            "description": paragraphs(
                rich(plain),
                f"<strong>Acceptance (what a test checks):</strong> {rich(precise)}",
                f"<strong>Category:</strong> {n['category']}. <strong>Verified by:</strong> {levels_in_words(n['ver'])}.")})
    return plan


# ------------------------------------------------------------------ SquashTM REST client
class Squash:
    def __init__(self, token):
        self.token = token

    def call(self, method, path, body=None):
        req = urllib.request.Request(BASE + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                     headers={"Authorization": "Bearer " + self.token, "Accept": "application/json", "Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                raw = r.read().decode()
                return r.status, json.loads(raw) if raw else None
        except urllib.error.HTTPError as e:
            raw = e.read().decode()
            try: return e.code, json.loads(raw)
            except Exception: return e.code, raw[:300]


def check_plan(reqs):
    names = [r["name"] for r in reqs]
    assert len(names) == len(set(names)), "requirement names must be unique"
    assert max(len(n) for n in names) <= 255 and max(len(r["ref"]) for r in reqs) <= 50
    too_long = [r["ref"] for r in reqs if len(r["title"]) > MAX_TITLE]
    assert not too_long, f"titles longer than {MAX_TITLE} characters: {too_long}"
    shortest = min(len(re.sub(r"<[^>]+>", "", r["description"].split("</p>")[0])) for r in reqs)
    print(f"titles: longest {max(len(r['title']) for r in reqs)} characters; shortest plain-language paragraph {shortest} characters")


def update_existing(sq, reqs):
    """Rewrite name and description of the requirements already in SquashTM (ids from requirements-map.json)."""
    mapping = json.load(open(MAP_FILE, encoding="utf-8"))["requirements"]
    missing = [r["ref"] for r in reqs if r["ref"] not in mapping]
    assert not missing, f"not in the id map: {missing}"
    done = 0
    for r in reqs:
        body = {"_type": "requirement", "current_version": {"_type": "requirement-version", "name": r["name"], "description": r["description"]}}
        st, res = sq.call("PATCH", f"/requirements/{mapping[r['ref']]['requirement_id']}", body)
        if st != 200:
            sys.exit(f"FAILED {r['ref']}: {st} {res}")
        mapping[r["ref"]]["name"] = r["name"]
        done += 1
    data = json.load(open(MAP_FILE, encoding="utf-8")); data["requirements"] = mapping
    json.dump(data, open(MAP_FILE, "w", encoding="utf-8"), indent=1)
    print(f"updated {done} requirements")


def main():
    plan = build_plan()
    reqs = plan["requirements"]
    by_folder = {}
    for r in reqs: by_folder[r["folder"]] = by_folder.get(r["folder"], 0) + 1
    print(f"parsed: {len(reqs)} requirements; per folder: {by_folder}; sub-folders: {len(plan['subfolders'])}")
    check_plan(reqs)
    if "--dry-run" in sys.argv:
        for r in reqs[:3] + reqs[-2:]: print("  e.g.", r["ref"], "|", r["criticality"], "|", r["name"])
        return

    sq = Squash(read_env()["SQUASH_API_TOKEN"])
    if "--update" in sys.argv:
        return update_existing(sq, reqs)

    st, data = sq.call("GET", "/projects?size=200")
    assert st == 200, f"cannot list projects: {st} {data}"
    projects = data.get("_embedded", {}).get("projects", [])
    project = next((x for x in projects if x["name"] == PROJECT_NAME), None)
    if project:
        st, content = sq.call("GET", f"/projects/{project['id']}/requirements-library/content?size=1")
        if st == 200 and content.get("page", {}).get("totalElements", 0) > 0:
            sys.exit(f"Project '{PROJECT_NAME}' already contains requirements: refusing to create duplicates (use --update to rewrite them).")
    else:
        st, project = sq.call("POST", "/projects", {"_type": "project", "name": PROJECT_NAME, "label": "Vikunja v2.8.0",
                                                    "description": "<p>Requirements of the Vikunja QA framework (BRD and SRS version 1.0).</p>"})
        assert st == 201, f"project creation failed: {st} {project}"
    pid = project["id"]
    print(f"project '{PROJECT_NAME}' id {pid}")

    folder_ids, sub_ids, created = {}, {}, {}
    for name in plan["folders"]:
        st, f = sq.call("POST", "/requirement-folders", {"_type": "requirement-folder", "name": name, "parent": {"_type": "project", "id": pid}})
        assert st == 201, f"folder {name}: {st} {f}"
        folder_ids[name] = f["id"]
    for g, name in plan["subfolders"].items():
        st, f = sq.call("POST", "/requirement-folders", {"_type": "requirement-folder", "name": name,
                                                         "parent": {"_type": "requirement-folder", "id": folder_ids["02_Functional_Requirements"]}})
        assert st == 201, f"sub-folder {name}: {st} {f}"
        sub_ids[g] = f["id"]
    print(f"folders created: {len(folder_ids)} root, {len(sub_ids)} sub-folders")

    for r in reqs:
        parent = sub_ids[r["subfolder"]] if "subfolder" in r else folder_ids[r["folder"]]
        body = {"_type": "requirement", "current_version": {
                    "_type": "requirement-version", "name": r["name"], "reference": r["ref"], "criticality": r["criticality"],
                    "category": {"code": r["category"]}, "status": "UNDER_REVIEW", "description": r["description"]},
                "parent": {"_type": "requirement-folder", "id": parent}}
        st, res = sq.call("POST", "/requirements", body)
        if st != 201:
            print(f"FAILED {r['ref']}: {st} {res}")
            json.dump(created, open(MAP_FILE, "w", encoding="utf-8"), indent=1)
            sys.exit(1)
        created[r["ref"]] = {"requirement_id": res["id"], "version_id": res["current_version"]["id"], "name": r["name"]}
    json.dump({"project_id": pid, "project": PROJECT_NAME, "requirements": created}, open(MAP_FILE, "w", encoding="utf-8"), indent=1)
    print(f"created {len(created)} requirements; id map saved to {os.path.relpath(MAP_FILE, ROOT)}")


if __name__ == "__main__":
    main()
