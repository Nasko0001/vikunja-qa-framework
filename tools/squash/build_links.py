"""Read docs/requirements/LINKS.md, validate it against the BRD and the SRS and expand it to requirement-level links.

Checks (the script exits with an error if one fails):
  - every identifier in the tables is a real requirement of the documents (BR-nn, SRS-F-nnn.m, SRS-NF-nnn) or a group (SRS-F-nnn)
  - section 2 (business rule -> requirements) equals SRS section 6 AND the business rules named in the group headers
  - section 3 (explicit constrains) equals the references written in the text of the non-functional requirements
  - section 6 (discrepancies) equals the D-nn references written in the clauses
  - no link points to itself, no pair is listed twice (in either direction for symmetric relations)
Output: tools/squash/requirement-links.json  (expanded, by document identifier; no SquashTM ids)
Usage:  python build_links.py
"""
import json, os, re, sys
import load_requirements as L

LINKS_MD = os.path.join(L.ROOT, "docs", "requirements", "LINKS.md")
OUT = os.path.join(L.HERE, "requirement-links.json")
ID = r"(?:BR-\d{2}|SRS-F-\d{3}(?:\.\d+)?|SRS-NF-\d{3})"


def sections(text):
    out, cur = {}, None
    for line in text.split("\n"):
        m = re.match(r"^## (\d+)\. ", line)
        if m:
            cur = int(m.group(1)); out[cur] = []
        elif cur and line.startswith("| ") and not line.startswith("| ---") and not re.match(r"^\| (Business rule|From|Clause) \|", line):
            out[cur].append(L.cells(line))
    return out


def main():
    groups, clauses, nfs, rules = L.parse()
    clause_ids = [c["ref"] for c in clauses]
    all_ids = set(clause_ids) | {n["ref"] for n in nfs} | {r["ref"] for r in rules}
    group_ids = set(groups)
    secs = sections(open(LINKS_MD, encoding="utf-8").read())
    errors = []

    def expand(token):
        token = token.strip()
        if token in group_ids:
            return [c for c in clause_ids if c.startswith(token + ".")]
        if token in all_ids:
            return [token]
        errors.append(f"unknown identifier: {token}")
        return []

    # ---- section 2: business rules -> requirements, against SRS section 6 and the group headers
    srs_lines = open(os.path.join(L.ROOT, "docs", "requirements", "SRS.md"), encoding="utf-8").read().split("\n")
    sec6 = {}
    for line in srs_lines:
        m = re.match(r"^\| (BR-\d\d) \| (.+) \|$", line)
        if m: sec6[m.group(1)] = sorted(re.findall(r"SRS-[A-Z]+-\d{3}(?:\.\d+)?", m.group(2)))
    links, seen = [], set()
    doc_sec2 = {}
    for br, rel, targets, basis in secs[2]:
        assert rel == "refines" and basis == "Explicit", (br, rel, basis)
        toks = sorted(re.findall(ID, targets)); doc_sec2[br] = toks
        for t in toks:
            for c in expand(t):
                links.append({"from": br, "relation": "refines", "to": c, "basis": "Explicit", "source": "LINKS section 2"})
    if doc_sec2 != sec6:
        errors.append(f"section 2 differs from SRS section 6: {sorted(set(map(str, doc_sec2.items())) ^ set(map(str, sec6.items())))}")
    header_map = {}
    for g, v in groups.items():
        for br in re.findall(r"BR-\d\d", v["brs"]): header_map.setdefault(br, set()).add(g)
    for br, toks in doc_sec2.items():
        in_groups = {t.split(".")[0] for t in toks if t.startswith("SRS-F-")}
        if in_groups != header_map.get(br, set()):
            errors.append(f"{br}: groups in section 2 {sorted(in_groups)} differ from group headers {sorted(header_map.get(br, []))}")

    # ---- sections 3 and 4 and 5: pairwise links
    nf_text_refs = {n["ref"]: set(re.findall(r"SRS-F-\d{3}(?:\.\d+)?", n["description"])) for n in nfs}
    for sec, expected_basis in ((3, "Explicit"), (4, "Inferred"), (5, "Inferred")):
        for row in secs[sec]:
            frm, rel, to, basis, why = row
            if basis != expected_basis: errors.append(f"section {sec}: unexpected basis in {row[:4]}")
            if rel not in ("constrains", "depends on", "related"): errors.append(f"unknown relation {rel}")
            for x in (frm, to):
                if x not in all_ids and x not in group_ids: errors.append(f"section {sec}: unknown requirement {x}")
            if frm == to: errors.append(f"self link {frm}")
            if sec == 3 and to not in nf_text_refs.get(frm, set()):
                errors.append(f"section 3: the text of {frm} does not cite {to}")
            for c_to in expand(to):
                links.append({"from": frm, "relation": rel, "to": c_to, "basis": basis, "source": f"LINKS section {sec}", "rationale": why})
    # every explicit reference of the NF text must be listed in section 3
    listed3 = {(r[0], r[2]) for r in secs[3]}
    for nf, refs in nf_text_refs.items():
        for ref in refs:
            if (nf, ref) not in listed3 and (nf, ref.split(".")[0]) not in listed3:
                errors.append(f"{nf} cites {ref} but section 3 has no such link")

    # ---- section 6: discrepancies
    cited = {c["ref"]: set(re.findall(r"D-\d\d", c["description"])) for c in clauses}
    cited = {k: v for k, v in cited.items() if v}
    listed6 = {r[0]: {r[1]} for r in secs[6]}
    if cited != listed6:
        errors.append(f"section 6 differs from the D-nn cited in the clauses: documents {cited} / list {listed6}")

    # ---- duplicates
    for l in links:
        key = (l["from"], l["relation"], l["to"]) if l["relation"] != "related" else (tuple(sorted((l["from"], l["to"]))), "related")
        if l["relation"] != "related": key = (l["from"], l["relation"], l["to"])
        if key in seen: errors.append(f"duplicate link {l['from']} {l['relation']} {l['to']}")
        seen.add(key)

    if errors:
        print("LINKS.md is NOT valid:"); [print(" -", e) for e in errors]; sys.exit(1)

    by_rel = {}
    for l in links: by_rel[(l["basis"], l["relation"])] = by_rel.get((l["basis"], l["relation"]), 0) + 1
    degree = {i: 0 for i in all_ids}
    for l in links: degree[l["from"]] += 1; degree[l["to"]] += 1
    unlinked = sorted(i for i, d in degree.items() if d == 0)
    json.dump({"source": "docs/requirements/LINKS.md", "links": links}, open(OUT, "w", encoding="utf-8"), indent=1)
    print(f"valid: {len(links)} requirement-level links written to {os.path.relpath(OUT, L.ROOT)}")
    for (basis, rel), n in sorted(by_rel.items()): print(f"  {basis:9} {rel:11} {n}")
    print(f"discrepancy references: {sum(len(v) for v in listed6.values())}")
    print(f"requirements with no link at all: {len(unlinked)} {unlinked}")


if __name__ == "__main__":
    main()
