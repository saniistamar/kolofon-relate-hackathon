"""The schema: the contract for every model read.

Loads schema.toml, refuses every field type but text and a list of
text (kolofon/001 R10), and prints the schema hash. The hash keys the
read cache: change the schema, and every read is taken again.

The contract also fixes the two laws of reading, so they live in one
place: what counts as not stated, and how a state is split into
sentences.
"""

import re
import sys
import tomllib

from . import config

# `Anonymous` and empty mean not stated; no edge is made from them
# (docs/fields.md). One definition, three users.
NOT_STATED = {"", "anonymous", "none", "n/a", "-"}

# A state splits into sentences at a terminal followed by a capital.
# One definition, two users (read, readings).
SENTENCE_RE = re.compile(r"(?<=[.!?)\]])\s+(?=[A-Z('\"])")

failures: list[str] = []


def need(cond: bool, what: str) -> None:
    if not cond:
        failures.append(what)


def load() -> dict:
    raw = tomllib.loads(config.SCHEMA_TOML.read_text(encoding="utf-8"))
    model = raw.get("model", {})
    need(model.get("name") == config.MODEL,
         f"model.name {model.get('name')!r} is not the pinned "
         f"{config.MODEL!r}")
    classes = raw.get("classes", {})
    need(bool(classes), "no classes")
    for cname, c in sorted(classes.items()):
        need(isinstance(c.get("record_field"), str) and c["record_field"],
             f"{cname}: record_field missing")
        need(c.get("grain") in ("sentence", "record"),
             f"{cname}: grain must be sentence or record")
        need(isinstance(c.get("instructions"), str) and c["instructions"],
             f"{cname}: instructions missing")
        fields = c.get("fields", {})
        need(bool(fields), f"{cname}: no fields")
        for fname, f in sorted(fields.items()):
            t = f.get("type", "text")
            need(t in ("text", "list"), f"{cname}.{fname}: type {t!r} refused")
            if t == "list":
                need(f.get("items") == "text",
                     f"{cname}.{fname}: a list may hold text only")
            need(isinstance(f.get("instructions"), str) and f["instructions"],
                 f"{cname}.{fname}: instructions missing")
    if failures:
        for f in failures:
            print(f"FAIL: {f}", file=sys.stderr)
        raise SystemExit(2)
    return raw


def fields_of(raw: dict, cname: str) -> dict:
    return raw["classes"][cname]["fields"]


def stated(v) -> bool:
    """Not stated means no edge (docs/fields.md)."""
    return (v or "").strip().lower() not in NOT_STATED


def split_sentences(text: str) -> list[str]:
    return [p.strip() for p in SENTENCE_RE.split(text or "") if p.strip()]


def main(argv=None) -> int:
    raw = load()
    h = config.schema_hash()
    print(f"schema {h}")
    for cname, c in sorted(raw["classes"].items()):
        fields = ", ".join(sorted(c["fields"]))
        print(f"  {cname}: {c['record_field']} per {c['grain']} ({fields})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
