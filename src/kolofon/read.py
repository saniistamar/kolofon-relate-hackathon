"""The reads: one request per state, cached by schema hash.

A state is one sentence (custody) or one record (acquisition,
content) of the committed `bl_record.csv`. The cache is
`data/calls/<schema-hash>.jsonl`; each line holds the schema hash,
the key — class, record, index, and a hash of the state text, so a
changed table re-reads — the exact request, and the response, with
provider account metadata scrubbed.

The cache is append-only and the reader supersedes: the last good
line for a key wins. A truncated read or a failed call is not done,
so a rerun takes it again. The key comes from OPENROUTER_API_KEY and
stops the run when absent. It is never printed and never written.
"""

import concurrent.futures
import csv
import hashlib
import json
import os
import sys
import threading
import urllib.error
import urllib.request

from . import config, schema

WORKERS = 6
LOCK = threading.Lock()

# provider account metadata never enters the record
SCRUB_KEYS = {"user_id", "account_id", "user", "accounts", "organization_id"}


def scrub(obj):
    if isinstance(obj, dict):
        return {k: scrub(v) for k, v in obj.items() if k not in SCRUB_KEYS}
    if isinstance(obj, list):
        return [scrub(x) for x in obj]
    return obj


def state_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()[:12]


def key_of(s: dict) -> dict:
    return {"class": s["class"], "record": s["record"], "index": s["index"],
            "state_hash": state_hash(s["text"])}


def states() -> list[dict]:
    """Every state to read, from the committed table."""
    out = []
    raw = schema.load()
    with open(config.NORMALIZED / "bl_record.csv", encoding="utf-8",
              newline="") as f:
        rows = list(csv.DictReader(f))
    for cname, c in sorted(raw["classes"].items()):
        field = c["record_field"]
        for r in rows:
            text = (r.get(field) or "").strip()
            if not text:
                continue
            if c["grain"] == "sentence":
                for i, part in enumerate(schema.split_sentences(text)):
                    out.append({"class": cname, "record": r["shelfmark"],
                                "index": i, "text": part})
            else:
                out.append({"class": cname, "record": r["shelfmark"],
                            "index": 0, "text": text})
    return out


def call(url: str, key: str, body: dict) -> tuple[int, dict | str]:
    req = urllib.request.Request(
        url, data=json.dumps(body).encode("utf-8"),
        headers={"Content-Type": "application/json",
                 "Authorization": f"Bearer {key}"},
        method="POST")
    try:
        with urllib.request.urlopen(req, timeout=300) as r:
            return r.status, json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8", "replace")


def good_keys_from_cache(path) -> set[tuple]:
    """Keys whose last line is a good read; anything else re-reads."""
    if not path.exists():
        return set()
    last: dict[tuple, dict] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        l = json.loads(line)
        k = l["key"]
        ident = (k["class"], k["record"], k["index"], k.get("state_hash", ""))
        last[ident] = l
    return {ident for ident, l in last.items()
            if l.get("status") == 200 and isinstance(l.get("response"), dict)
            and not l["response"].get("truncated")}


def main(argv=None) -> int:
    argv = list(argv or [])
    only = None
    limit = None
    url = None
    workers = WORKERS
    it = iter(argv)
    for a in it:
        if a == "--only":
            only = next(it)
        elif a == "--limit":
            limit = int(next(it))
        elif a == "--url":
            url = next(it)
        elif a == "--workers":
            workers = int(next(it))
        else:
            print(f"read: unknown argument {a!r}", file=sys.stderr)
            return 2

    key = config.api_key()
    if not key:
        print(f"read: no {config.KEY_ENV} in the environment; "
              "the reads stay in the cache as they are", file=sys.stderr)
        return 1
    url = url or os.environ.get(config.URL_ENV) or config.EXTRACT_URL

    raw = schema.load()
    h = config.schema_hash()
    path = config.cache_path(h)
    config.CALLS.mkdir(parents=True, exist_ok=True)
    done = good_keys_from_cache(path)

    todo = [s for s in states()
            if (s["class"], s["record"], s["index"], state_hash(s["text"]))
            not in done]
    if only:
        todo = [s for s in todo if s["class"] == only]
    if limit is not None:
        todo = todo[:limit]
    print(f"read: schema {h}, {len(todo)} states to read, {len(done)} cached")

    def payload(f: dict) -> dict:
        # the endpoint requires an explicit type on every field
        out = dict(f)
        out.setdefault("type", "text")
        return out

    fields = {c: {n: payload(f) for n, f in cdef["fields"].items()}
              for c, cdef in raw["classes"].items()}

    def one(s: dict):
        body = {"model": config.MODEL, "state": s["text"],
                "fields": fields[s["class"]]}
        status, resp = call(url, key, body)
        return s, body, status, resp

    ok = fail = 0
    with open(path, "a", encoding="utf-8", newline="\n") as f:
        with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as ex:
            futures = [ex.submit(one, s) for s in todo]
            for fut in concurrent.futures.as_completed(futures):
                s, body, status, resp = fut.result()
                if isinstance(resp, str):
                    try:
                        resp = json.loads(resp)
                    except json.JSONDecodeError:
                        resp = {"error": {"raw": resp[:2000]}}
                line = json.dumps(
                    {"schema": h, "key": key_of(s), "request": body,
                     "status": status, "response": scrub(resp)},
                    ensure_ascii=False, sort_keys=True)
                with LOCK:
                    f.write(line + "\n")
                    f.flush()
                good = status == 200 and isinstance(resp, dict) \
                    and not resp.get("truncated")
                if good:
                    ok += 1
                else:
                    fail += 1
                    why = "truncated" if isinstance(resp, dict) \
                        and resp.get("truncated") else f"HTTP {status}"
                    print(f"  {s['class']} {s['record']}#{s['index']}: {why}",
                          file=sys.stderr)
    print(f"read: {ok} ok, {fail} failed; cache {path.name}")
    return 0 if fail == 0 else 1
