"""The projection: rows in, a store out. `kolofon.rl` is the vault.

The rows (native + readings) become CSVs in `data/import/` with
neo4j-admin import headers — the node id column is the name, the
literal, byte for byte — and `relate import` builds the committed
`.rl` bundle in one streaming pass (kolofon/001 R19). There are no
notes and no markdown: identity is the literal all the way down.

Every relation target is a row in a node file, so every target is a
named node; that is R11's law in its store form. `data/
store-manifest.json` records what the store must hold; `check` makes
the store prove it. Two runs, same rows, same store — the digest
command prints the proof.
"""

import csv
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from collections import defaultdict

from . import config, native, readings

LABELS = ["Manuscript", "Text", "Name", "Place", "Collection",
          "Language", "Script"]

# columns with a type; every other column reads as string
COLUMN_TYPES = {"span_start": "int", "span_end": "int", "item_no": "int",
                "part": "int", "confidence": "float"}


def cell(v) -> str:
    """One CSV cell. None means absent; the import drops it."""
    if v is None:
        return ""
    if isinstance(v, str):
        return v
    if isinstance(v, float):
        return repr(v)
    return str(v)


class Vault:
    """Rows in; one node identity per (label, name); relations carry
    their evidence as properties."""

    def __init__(self):
        self.nodes: dict[tuple[str, str], dict[str, set]] = defaultdict(
            lambda: defaultdict(set))
        self.edges: dict[tuple, list] = defaultdict(list)

    def node(self, label: str, name: str, props: dict | None = None):
        slot = self.nodes[(label, name)]
        for k, v in (props or {}).items():
            if v is None or v == "":
                continue
            slot[k].add(v if isinstance(v, str) else json.dumps(v, sort_keys=True))

    def add(self, r: dict):
        self.node(r["src_label"], r["src_name"])
        if r["relation"]:
            self.node(r["tgt_label"], r["tgt_name"])
            self.edges[(r["src_label"], r["src_name"], r["relation"],
                        r["tgt_label"], r["tgt_name"])].append(r["props"])


def write_csvs(v: Vault) -> tuple[list, list, dict, dict]:
    """The import files. Returns the CLI argument list, the per-type
    file list, and the expected counts."""
    imp = config.IMPORT
    if imp.exists():
        shutil.rmtree(imp)
    (imp / "csv").mkdir(parents=True)
    node_args, node_counts = [], {}
    for label in LABELS:
        names = sorted(n for (l, n) in v.nodes if l == label)
        if not names:
            continue
        cols = sorted({k for n in names for k in v.nodes[(label, n)]})
        path = imp / "csv" / f"{label}.nodes.csv"
        with open(path, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow([f"name:ID({label})"]
                       + [f"{c}:{COLUMN_TYPES.get(c, 'string')}" for c in cols])
            for n in names:
                props = v.nodes[(label, n)]
                w.writerow([n] + ["; ".join(sorted(props[c])) if c in props else ""
                                  for c in cols])
        node_args += ["--nodes", f"{label}={path}"]
        node_counts[label] = len(names)

    by_type: dict[str, list] = defaultdict(list)
    for (sl, sn, rel, tl, tn), entries in sorted(v.edges.items()):
        for p in entries:
            by_type[rel].append((sl, sn, tl, tn, p))
    rel_args, edge_counts = [], {}
    for rel in sorted(by_type):
        rows = by_type[rel]
        cols = sorted({k for (_, _, _, _, p) in rows for k in p
                       if p[k] is not None and p[k] != ""})
        sl, tl = rows[0][0], rows[0][2]
        path = imp / "csv" / f"{rel}.rels.csv"
        with open(path, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow([f":START_ID({sl})", f":END_ID({tl})"]
                       + [f"{c}:{COLUMN_TYPES.get(c, 'string')}" for c in cols])
            for (_, sn, _, tn, p) in rows:
                w.writerow([sn, tn] + [cell(p.get(c)) for c in cols])
        rel_args += ["--relationships", f"{rel}={path}"]
        edge_counts[rel] = len(rows)
    return node_args, rel_args, node_counts, edge_counts


def import_store(node_args, rel_args) -> tuple[int, str]:
    """One streaming pass: the CSVs become the committed bundle."""
    if config.STORE.exists():
        config.STORE.unlink()
    cmd = ["relate", "import", "--database", str(config.STORE), "--json",
           *node_args, *rel_args]
    p = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=3600)
    return p.returncode, (p.stdout + p.stderr).strip()


def collect() -> Vault:
    v = Vault()
    for r in native.rows():
        v.add(r)
    rows, _ = readings.readings()
    for r in rows:
        v.add(r)
    return v


def digest() -> str:
    """The canonical export, hashed: every node and every relation
    with all its properties, sorted. Two stores agree iff the digests
    agree."""
    h = hashlib.sha256()
    queries = [
        "MATCH (n) RETURN labels(n)[0] AS l, n.name AS name, "
        "properties(n) AS p",
        "MATCH (a)-[r]->(b) RETURN labels(a)[0] AS al, a.name AS an, "
        "type(r) AS t, labels(b)[0] AS bl, b.name AS bn, "
        "properties(r) AS p",
    ]
    for q in queries:
        rows = []
        with tempfile.NamedTemporaryFile("w+", encoding="utf-8",
                                         newline="", suffix=".json",
                                         delete=False) as out:
            path = out.name
            p = subprocess.run(["relate", "query", q, "--database",
                                str(config.STORE), "--read-only",
                                "--mode", "json"], stdout=out,
                               stderr=subprocess.PIPE, text=True,
                               encoding="utf-8", errors="replace", timeout=3600)
        if p.returncode != 0:
            raise SystemExit(f"digest: {p.stderr[:300]}")
        with open(path, encoding="utf-8") as f:
            data = json.load(f)["data"]
        for row in sorted(data, key=lambda r: json.dumps(r, sort_keys=True,
                                                          ensure_ascii=False)):
            h.update(json.dumps(row, sort_keys=True,
                                ensure_ascii=False).encode("utf-8"))
            h.update(b"\n")
    return h.hexdigest()


def main(argv=None) -> int:
    v = collect()
    node_args, rel_args, node_counts, edge_counts = write_csvs(v)
    rc, report = import_store(node_args, rel_args)
    print(f"project: {sum(node_counts.values())} nodes "
          f"({', '.join(f'{k}: {n}' for k, n in sorted(node_counts.items()))})")
    print(f"project: {sum(edge_counts.values())} edges "
          f"({', '.join(f'{k}: {n}' for k, n in sorted(edge_counts.items()))})")
    if rc != 0:
        print(f"project: relate import exit {rc}: {report[:400]}",
              file=sys.stderr)
        return rc
    try:
        parsed = json.loads(report)
        store_nodes = parsed.get("nodes_by_label", {})
        store_edges = parsed.get("relationships_by_type", {})
        rejected = parsed.get("rejected", {}).get("total", -1)
    except json.JSONDecodeError:
        print(f"project: unparseable import report: {report[:200]}",
              file=sys.stderr)
        return 1
    ok = store_nodes == node_counts and store_edges == edge_counts
    print(f"project: import agrees with the rows: {ok}, rejected rows: {rejected}")
    manifest = {"nodes": node_counts, "edges": edge_counts,
                "store": config.STORE.name}
    (config.DATA / "store-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=1, sort_keys=True)
        + "\n", encoding="utf-8", newline="\n")
    if not ok:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
