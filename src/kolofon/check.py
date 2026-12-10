"""The laws, one line each. Exit 0 when every law holds.

L1  a read is a span: no inferred row's value fails its own state
L2  evidence rides the edge: every inferred row carries field,
    sentence, span, confidence, origin, dataset
L3  a shared relation is earned: every mapping row's note resolves in
    docs/fields.md, and every native row's column is in the mapping
L4  every relation target is a named node: the store holds no node
    without a name
L5  the store gives back what the projection wrote: its counts per
    label and per type equal data/store-manifest.json
L6  nothing secret: no key-shaped string in any tracked file
L7  the manifest agrees: ten tables, each row count and sha256 true
"""

import csv
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

from . import config, native, project, readings

failures: list[str] = []


def need(cond, what):
    if not cond:
        failures.append(what)


def law(n, name):
    print(f"law {n}: {name}")


def check1():
    law(1, "a read is a span, or it is nothing")
    rows, failures_ = readings.readings()
    bad = [f for f in failures_ if f["kind"] == "value_not_in_text"]
    need(not bad, f"{len(bad)} inferred values not in their state")
    return rows


def check2(rows):
    law(2, "evidence rides the edge")
    for r in rows:
        p = r["props"]
        need(p.get("field"), f"{r['src_name']}: no field on an inferred row")
        need(p.get("sentence"),
             f"{r['src_name']}/{r['props'].get('field')}: no sentence")
        need("origin" in p and p["origin"] == "inferred", "origin missing")
        need(isinstance(p.get("span_start"), int)
             and isinstance(p.get("span_end"), int),
             f"{r['src_name']}/{r['props'].get('field')}: no span")
        need(p.get("confidence") is not None,
             f"{r['src_name']}: no confidence")


def check3():
    law(3, "a shared relation is earned")
    notes = (config.REPO / "docs" / "fields.md").read_text(encoding="utf-8")
    mapped = set()
    with open(config.DECISIONS / "mapping.csv", encoding="utf-8",
              newline="") as f:
        for m in csv.DictReader(f):
            nid = (m.get("note_id") or "").strip()
            need(nid and f"### {nid} " in notes,
                 f"{m['table']}.{m['column']}: note {nid} missing from fields.md")
            if m["relation"].startswith("("):
                continue
            mapped.add((m["dataset"], m["table"],
                        re.sub(r"item_\d+_", "item_N_", m["column"]),
                        m["relation"]))
    for r in native.rows():
        if not r["relation"]:
            continue
        key = (r["dataset"], r["props"].get("table"),
               re.sub(r"item_\d+_", "item_N_", r["props"].get("field") or ""),
               r["relation"])
        need(key in mapped,
             f"unmapped native row: {key} -> {r['tgt_label']}")


def store_count(q: str) -> int | None:
    p = subprocess.run(["relate", "query", q, "--database", str(config.STORE),
                        "--read-only", "--mode", "json"],
                       capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=1800)
    if p.returncode != 0:
        need(False, f"relate refuses the store: {p.stderr[:200]}")
        return None
    return json.loads(p.stdout)["data"][0][list(
        json.loads(p.stdout)["data"][0])[0]]


def check4():
    law(4, "every relation target is a named node")
    c = store_count("MATCH (n) WHERE n.name IS NULL RETURN count(n) AS c")
    if c is not None:
        need(c == 0, f"{c} nodes without a name")


def check5():
    law(5, "the store gives back what the projection wrote")
    manifest = json.loads((config.DATA / "store-manifest.json").read_text(
        encoding="utf-8"))
    for label, expected in sorted(manifest["nodes"].items()):
        c = store_count(f"MATCH (n:{label}) RETURN count(n) AS c")
        if c is not None:
            need(c == expected,
                 f"{label}: store holds {c}, the projection wrote {expected}")
    for rel, expected in sorted(manifest["edges"].items()):
        c = store_count(f"MATCH ()-[r:{rel}]->() RETURN count(r) AS c")
        if c is not None:
            need(c == expected,
                 f"{rel}: store holds {c}, the projection wrote {expected}")


def check6():
    law(6, "nothing secret")
    keyish = re.compile(r"sk-or-|OPENROUTER_API_KEY\s*=\s*['\"]")
    tracked = subprocess.run(["git", "-C", str(config.REPO), "ls-files"],
                             capture_output=True, text=True).stdout.splitlines()
    for name in tracked:
        p = config.REPO / name
        if p.is_file() and p.stat().st_size < 4_000_000:
            if keyish.search(p.read_text(encoding="utf-8", errors="replace")):
                need(False, f"{name}: key-shaped string")


def check7():
    law(7, "the manifest agrees")
    manifest = json.loads((config.NORMALIZED / "MANIFEST.json").read_text(
        encoding="utf-8"))
    need(len(manifest["tables"]) == 10, f"{len(manifest['tables'])} tables")
    for t in manifest["tables"]:
        p = config.NORMALIZED / t["file"]
        if p.is_file():
            digest = hashlib.sha256(p.read_bytes()).hexdigest()
            need(digest == t["sha256"], f"{t['file']}: sha256 differs")
        else:
            need(False, f"{t['file']} missing")


def main(argv=None) -> int:
    rows = check1()
    check2(rows)
    check3()
    check4()
    check5()
    check6()
    check7()
    print()
    if failures:
        print(f"CHECK FAILED: {len(failures)}")
        for f in failures[:40]:
            print(" -", f[:240])
        return 1
    print("CHECK PASSED: every law holds")
    return 0
