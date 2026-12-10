"""The readings: cache lines in, relation rows out, spans only.

The law (kolofon/001 D4): a row counts only when its value occurs
verbatim in the state it was read from. The cache is an append log;
the reader supersedes: the last good line for a key wins, and an
earlier line is never read. A key with no good line yields failures
from its last attempt.

The model's span wins when it slices the state exactly (`span_source:
"model"`); otherwise a unique occurrence is located (`"located"`);
otherwise the row carries its value, the sentinel position -1, and
`span_source: "none"`. A value that says nothing (`Anonymous`, empty)
earns no row at all. Nothing is invented: a party edge carries only
what the same state says.

Row shape (shared with native.py):

    {origin, dataset, src_label, src_name, relation, tgt_label,
     tgt_name, props}
"""

import json
import re

from . import config, schema

NOT_STATED_INFO = "not_stated"
SENTENCE_RE = schema.SENTENCE_RE  # one definition, in the contract
TRANSFER_ROLES = (("transfer_from", "from_party"),
                  ("transfer_to", "to_party"))


def sentences_with_spans(state: str) -> list[tuple[int, int, str]]:
    out = []
    pos = 0
    for part in SENTENCE_RE.split(state):
        start = state.find(part, pos)
        if start < 0:
            continue
        out.append((start, start + len(part), part))
        pos = start + len(part)
    return out


def locate(state: str, value: str, span) -> tuple[int, int, str]:
    """(start, end, span_source): model | located | none."""
    if (isinstance(span, list) and len(span) == 2
            and all(isinstance(x, int) for x in span)
            and 0 <= span[0] < span[1] <= len(state)
            and state[span[0]:span[1]] == value):
        return span[0], span[1], "model"
    n = state.count(value)
    if n == 1:
        a = state.find(value)
        return a, a + len(value), "located"
    return -1, -1, "none"


def sentence_of(state: str, start: int) -> str:
    """The true sentence a value sits in; the state when unknown."""
    if start < 0:
        return state
    for a, b, text in sentences_with_spans(state):
        if a <= start < b:
            return text
    return state


def bl_shelfmarks() -> set[str]:
    import csv
    with open(config.NORMALIZED / "bl_record.csv", encoding="utf-8",
              newline="") as f:
        return {r["shelfmark"] for r in csv.DictReader(f)}


def edge(src_label, src_name, relation, tgt_label, tgt_name, **props):
    return {"origin": "inferred", "dataset": "british-library",
            "src_label": src_label, "src_name": src_name,
            "relation": relation, "tgt_label": tgt_label,
            "tgt_name": tgt_name, "props": props}


def good_lines(path) -> list[dict]:
    """The winning line per key: last good read wins; a key with no
    good read keeps its last attempt, for the failure record."""
    if not path.exists():
        return []
    last: dict[tuple, dict] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        l = json.loads(line)
        k = l["key"]
        ident = (k["class"], k["record"], k["index"], k.get("state_hash", ""))
        last[ident] = l
    winners: dict[tuple, dict] = {}
    for ident, l in last.items():
        k = l["key"]
        ident2 = (k["class"], k["record"], k["index"])
        good = (l.get("status") == 200 and isinstance(l.get("response"), dict)
                and not l["response"].get("truncated"))
        if good or ident2 not in winners:
            winners[ident2] = l
    # a later good line beats an earlier bad one; a key with no good
    # line keeps its last attempt, for the failure record
    return list(winners.values())


def readings() -> tuple[list[dict], list[dict]]:
    """(rows, failures) from the read cache, as relation rows."""
    raw = schema.load()
    text_fields = {c: sorted(n for n, f in cdef["fields"].items()
                             if f.get("type", "text") == "text")
                   for c, cdef in raw["classes"].items()}
    list_fields = {c: sorted(n for n, f in cdef["fields"].items()
                             if f.get("type") == "list")
                   for c, cdef in raw["classes"].items()}
    shelfmarks = bl_shelfmarks()
    rows: list[dict] = []
    failures: list[dict] = []
    path = config.cache_path(config.schema_hash())

    for l in good_lines(path):
        key = l["key"]
        rec = key["record"]
        cls = key["class"]
        base_fail = {"dataset": "british-library", "class": cls,
                     "record": rec, "index": key["index"]}
        if l.get("status") != 200 or not isinstance(l.get("response"), dict):
            failures.append({**base_fail, "kind": "http_error",
                             "detail": str(l.get("response"))[:200]})
            continue
        resp = l["response"]
        if resp.get("truncated"):
            failures.append({**base_fail, "kind": "truncated", "detail": ""})
            continue
        state = l["request"]["state"]
        answers = resp.get("answers") or {}

        # every value is checked verbatim before it earns anything
        single: dict[str, tuple[str, int, int, str]] = {}
        lists: dict[str, list[tuple[str, int, int, str]]] = {}
        for f in text_fields[cls]:
            a = answers.get(f)
            if a is None:
                failures.append({**base_fail, "kind": "missing_answer",
                                 "detail": f})
                continue
            v = a.get("value")
            if v is None or v == "":
                continue
            if not isinstance(v, str):
                failures.append({**base_fail, "kind": "bad_type",
                                 "detail": f})
                continue
            if not schema.stated(v):
                failures.append({**base_fail, "kind": NOT_STATED_INFO,
                                 "detail": f"{f}: {v[:60]}"})
                continue
            s, e, src = locate(state, v, a.get("span"))
            if src == "none" and v not in state:
                failures.append({**base_fail, "kind": "value_not_in_text",
                                 "detail": f"{f}: {v[:120]}"})
                continue
            if a.get("span") and src != "model":
                failures.append({**base_fail, "kind": "span_mismatch",
                                 "detail": f"{f}: {v[:80]}"})
            single[f] = (v, s, e, src)
        for f in list_fields[cls]:
            a = answers.get(f)
            if a is None:
                failures.append({**base_fail, "kind": "missing_answer",
                                 "detail": f})
                continue
            v = a.get("value")
            if not isinstance(v, list):
                continue
            spans = a.get("spans") or []
            got = []
            for i, item in enumerate(v):
                if not isinstance(item, str) or not item.strip():
                    continue
                if not schema.stated(item):
                    failures.append({**base_fail, "kind": NOT_STATED_INFO,
                                     "detail": f"{f}: {item[:60]}"})
                    continue
                sp = spans[i] if i < len(spans) else None
                s, e, src = locate(state, item, sp)
                if src == "none" and item not in state:
                    failures.append({**base_fail, "kind": "value_not_in_text",
                                     "detail": f"{f}: {item[:120]}"})
                    continue
                if sp and src != "model":
                    failures.append({**base_fail, "kind": "span_mismatch",
                                     "detail": f"{f}: {item[:80]}"})
                got.append((item, s, e, src))
            lists[f] = got

        def ev(f, sentence):
            return {"field": f, "sentence": sentence, "origin": "inferred"}

        def conf(f):
            a = answers.get(f) or {}
            return {"confidence": a.get("confidence")}

        if cls in ("custody", "acquisition"):
            shared = {}
            for f in ("verb", "date_as_written", "place"):
                if f in single:
                    shared[f] = single[f][0]
            parties = 0
            for role, f in TRANSFER_ROLES:
                if f in single:
                    v, s, e, src = single[f]
                    parties += 1
                    rows.append(edge("Manuscript", rec, "mentions", "Name", v,
                                     kind="party", role=role,
                                     span_start=s, span_end=e,
                                     span_source=src, **shared, **ev(f, state),
                                     **conf(f)))
            if not parties and any(f in single for f in
                                   ("verb", "date_as_written", "place")):
                failures.append({**base_fail, "kind": "partyless_transfer",
                                 "detail": "; ".join(f"{k}={v}" for k, v
                                                     in shared.items())[:160]})
            continue

        # content: one record, many relations
        cites = []
        if "cited_shelfmarks" in lists:
            for item, s, e, src in lists["cited_shelfmarks"]:
                sent = sentence_of(state, s)
                if item in shelfmarks:
                    cites.append(edge("Manuscript", rec, "cites",
                                      "Manuscript", item,
                                      span_start=s, span_end=e,
                                      span_source=src, sentence=sent,
                                      field="cited_shelfmarks",
                                      origin="inferred",
                                      confidence=(answers.get("cited_shelfmarks")
                                                  or {}).get("confidence")))
                else:
                    rows.append(edge("Manuscript", rec, "mentions", "Name",
                                     item, kind="shelfmark", span_start=s,
                                     span_end=e, span_source=src,
                                     sentence=sent, field="cited_shelfmarks",
                                     origin="inferred",
                                     confidence=(answers.get("cited_shelfmarks")
                                                 or {}).get("confidence")))
        if "defect_note" in single:
            v = single["defect_note"][0]
            for c in cites:
                c["props"]["defect"] = v
        rows.extend(cites)

        if "copied_by" in single:
            v, s, e, src = single["copied_by"]
            props = {"role": "copyist", "span_start": s, "span_end": e,
                     "span_source": src,
                     **ev("copied_by", sentence_of(state, s)),
                     **conf("copied_by")}
            if "copied_date_as_written" in single:
                props["date_as_written"] = single["copied_date_as_written"][0]
            rows.append(edge("Manuscript", rec, "copied_by", "Name", v, **props))
        if "copied_place" in single:
            v, s, e, src = single["copied_place"]
            props = {"kind": "place", "role": "place_of_copying",
                     "span_start": s, "span_end": e, "span_source": src,
                     **ev("copied_place", sentence_of(state, s)),
                     **conf("copied_place")}
            if "copied_date_as_written" in single:
                props["date_as_written"] = single["copied_date_as_written"][0]
            rows.append(edge("Manuscript", rec, "mentions", "Name", v, **props))

        if "same_scribe_with" in single:
            v, s, e, src = single["same_scribe_with"]
            sent = sentence_of(state, s)
            if v in shelfmarks:
                rows.append(edge("Manuscript", rec, "same_hand", "Manuscript",
                                 v, span_start=s, span_end=e, span_source=src,
                                 **ev("same_scribe_with", sent),
                                 **conf("same_scribe_with")))
            else:
                rows.append(edge("Manuscript", rec, "mentions", "Name", v,
                                 kind="shelfmark", span_start=s, span_end=e,
                                 span_source=src,
                                 **ev("same_scribe_with", sent),
                                 **conf("same_scribe_with")))

        for f, relation, kind in (("works", "contains", None),
                                  ("versions", "said_to_be", None),
                                  ("places", "mentions", "place"),
                                  ("persons", "mentions", "person")):
            for item, s, e, src in lists.get(f, []):
                sent = sentence_of(state, s)
                props = {k: v for k, v in (("kind", kind),) if v}
                if relation == "said_to_be":
                    props["as_printed"] = item
                rows.append(edge("Manuscript", rec, relation,
                                 "Text" if relation != "mentions" else "Name",
                                 item, span_start=s, span_end=e,
                                 span_source=src,
                                 **props, **ev(f, sent), **conf(f)))
    return rows, failures


GATING = {"value_not_in_text", "truncated", "bad_type", "missing_answer",
          "http_error"}


def main(argv=None) -> int:
    rs, failures = readings()
    kinds: dict[str, int] = {}
    for f in failures:
        kinds[f["kind"]] = kinds.get(f["kind"], 0) + 1
    bad = sum(n for k, n in kinds.items() if k in GATING)
    print(f"readings: {len(rs)} rows, {len(failures)} failures "
          f"({', '.join(f'{k}: {n}' for k, n in sorted(kinds.items())) or 'none'})")
    return 1 if bad else 0
