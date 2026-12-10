"""Run one named query with its parameters.

A query file is Cypher with a header of `//` comments:

    // Q01 - citations between catalogue records
    // question: Which records cite each other?
    // param: limit=20
    MATCH (a:Manuscript)-[r:cites]->(b:Manuscript) ...
    LIMIT $limit

`param: k=v` lines become `$k` substitutions: numbers pass bare,
anything else is quoted as a string. The result lands in
`queries/results/<stem>.json`.
"""

import json
import re
import subprocess
import sys
from pathlib import Path

from . import config

PARAM = re.compile(r"^\s*//\s*param:\s*(\w+)\s*=\s*(.*?)\s*$", re.M)


def build_cypher(text: str) -> tuple[str, dict]:
    params = {m.group(1): m.group(2) for m in PARAM.finditer(text)}
    body = "\n".join(l for l in text.splitlines()
                     if not l.strip().startswith("//")).strip()
    for k, v in params.items():
        needle = f"${k}"
        if needle not in body:
            continue
        rep = v if re.fullmatch(r"-?\d+(\.\d+)?", v) else json.dumps(v)
        body = body.replace(needle, rep)
    return body, params


def run_query(body: str) -> tuple[int, str]:
    p = subprocess.run(["relate", "query", body, "--database",
                        str(config.STORE), "--read-only", "--mode", "json"],
                       capture_output=True, text=True, encoding="utf-8",
                       errors="replace", timeout=600)
    return p.returncode, (p.stdout + p.stderr).strip()


def main(argv=None) -> int:
    argv = list(argv or [])
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__.strip())
        return 0
    path = Path(argv[0])
    if not path.is_absolute():
        candidate = config.QUERIES / path.name
        path = candidate if candidate.is_file() else path
    if not path.is_file():
        print(f"query: no file at {path}", file=sys.stderr)
        return 2
    body, params = build_cypher(path.read_text(encoding="utf-8"))
    rc, out = run_query(body)
    if rc != 0:
        print(f"query: exit {rc}\n{out[:600]}", file=sys.stderr)
        return rc
    try:
        data = json.loads(out)
    except json.JSONDecodeError:
        print(f"query: unparseable output\n{out[:600]}", file=sys.stderr)
        return 1
    out_path = config.RESULTS / f"{path.stem}.json"
    config.RESULTS.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps({
        "query": path.name,
        "question": (re.search(r"^\s*//\s*question:\s*(.*)$", 
                               path.read_text(encoding="utf-8"), re.M) or [None, ""])[1].strip(),
        "params": params,
        "result": data,
    }, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    rows = data.get("data") if isinstance(data, dict) else data
    n = len(rows) if isinstance(rows, list) else 0
    print(f"query: {path.name} -> {n} rows -> {out_path}")
    return 0
