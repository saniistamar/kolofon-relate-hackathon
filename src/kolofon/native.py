"""The native rows: committed tables to relation rows, through the
mapping.

Every mapping row with a real relation has one emitter here, keyed by
(table, column). A row is:

    {origin, dataset, src_label, src_name, relation, tgt_label,
     tgt_name, props}

The target node is registered too; the projection writes a note for
every target (kolofon/001 R11). `Anonymous` and empty mean not
stated; no edge is made from them (docs/fields.md).
"""

import csv

from . import config, schema

stated = schema.stated


def load_table(name: str) -> list[dict]:
    with open(config.NORMALIZED / f"{name}.csv", encoding="utf-8",
              newline="") as f:
        return list(csv.DictReader(f))


def row(origin, dataset, src_label, src_name, relation, tgt_label, tgt_name,
        **props) -> dict:
    return {"origin": origin, "dataset": dataset, "src_label": src_label,
            "src_name": src_name, "relation": relation,
            "tgt_label": tgt_label, "tgt_name": tgt_name, "props": props}


def label_set(values: str) -> list[str]:
    """A column that holds several labels: newlines or pipes."""
    parts = [p.strip() for p in (values or "").replace("|", "\n").split("\n")]
    return [p for p in parts if stated(p)]


def unique_labels(rows: list[dict], col: str) -> dict[str, list[dict]]:
    """label -> every gazetteer row that carries it."""
    out: dict[str, list[dict]] = {}
    for r in rows:
        out.setdefault(r[col], []).append(r)
    return out


class Emitter:
    """Emits rows for one mapping entry."""

    def __init__(self):
        self.bl_shelfmarks: set[str] = set()
        self.bl_titles: dict[str, str] = {}
        self.ds_dates: dict[str, dict] = {}
        self.ws_index_rows: dict[str, dict] = {}
        self.ws_leaf_rows: list[dict] = []
        self._prepared = False

    def prepare(self):
        if self._prepared:
            return
        bl = load_table("bl_record")
        for r in bl:
            self.bl_shelfmarks.add(r["shelfmark"])
            self.bl_titles[r["shelfmark"]] = r["title"]
        ds = load_table("dreamsea_detail")
        for r in ds:
            self.ds_dates[r["msid"]] = {
                "date_gregorian": (r["copying_date_in_gregorian"] or "").strip(),
                "date_native": (r["copying_date_in_native_date"] or "").strip(),
            }
        idx = load_table("wikisource_index")
        for r in idx:
            self.ws_index_rows[scan_name(r["title"])] = r
        self.ws_leaf_rows = load_table("wikisource_leaf")
        self._prepared = True

    # --- british library -------------------------------------------------

    def bl_record(self, r: dict, col: str, relation: str) -> list[dict]:
        ms = r["shelfmark"]
        out = []
        if col == "collection_area" and stated(r[col]):
            out.append(row("native", "british-library", "Manuscript", ms,
                           "held_by", "Collection", r[col], field=col))
        elif col == "place_of_origin" and stated(r[col]):
            out.append(row("native", "british-library", "Manuscript", ms,
                           "originated_in", "Place", r[col].strip(),
                           field=col))
        elif col in ("language", "languages"):
            for i, lang in enumerate(label_set(r[col])):
                out.append(row("native", "british-library", "Manuscript", ms,
                               "written_in", "Language", lang,
                               field=col, part=i))
        elif col == "script" and stated(r[col]):
            for i, sc in enumerate(label_set(r[col])):
                out.append(row("native", "british-library", "Manuscript", ms,
                               "in_script", "Script", sc,
                               field=col, part=i))
        return out

    # --- dreamsea ---------------------------------------------------------

    def dreamsea_detail(self, r: dict, col: str, relation: str) -> list[dict]:
        self.prepare()
        ms = f"DREAMSEA msid {r['msid']}"
        dates = {k: v for k, v in self.ds_dates.get(r["msid"], {}).items()
                 if stated(v)}
        out = []
        if relation == "copied_by" and stated(r[col]):
            out.append(row("native", "dreamsea", "Manuscript", ms,
                           "copied_by", "Name", r[col].strip(),
                           role="copyist", field=col, **dates))
        elif relation == "sponsored_by" and stated(r[col]):
            out.append(row("native", "dreamsea", "Manuscript", ms,
                           "sponsored_by", "Name", r[col].strip(),
                           role="sponsor", field=col, **dates))
        elif relation == "copied_at" and stated(r[col]):
            out.append(row("native", "dreamsea", "Manuscript", ms,
                           "copied_at", "Place", r[col].strip(),
                           field=col, **dates))
        elif relation == "held_by" and stated(r[col]):
            out.append(row("native", "dreamsea", "Manuscript", ms,
                           "held_by", "Collection", r[col].strip(),
                           field=col))
        elif relation == "located_at" and stated(r[col]):
            out.append(row("native", "dreamsea", "Manuscript", ms,
                           "located_at", "Place", r[col].strip(),
                           field=col))
        elif relation == "in_script" and stated(r[col]):
            for i, sc in enumerate(label_set(r[col])):
                out.append(row("native", "dreamsea", "Manuscript", ms,
                               "in_script", "Script", sc,
                               field=col, part=i))
        elif relation == "authored_by" and stated(r[col]):
            n = col.split("_")[1]
            out.append(row("native", "dreamsea", "Manuscript", ms,
                           "authored_by", "Name", r[col].strip(),
                           role="author", item_no=n, field=col))
        elif relation == "contains":
            n = col.split("_")[1]
            variant = col.rsplit("_", 1)[-1]
            if stated(r[col]):
                out.append(row("native", "dreamsea", "Manuscript", ms,
                               "contains", "Text", r[col].strip(),
                               item_no=n, script_variant=variant, field=col))
        elif relation == "written_in":
            n = col.split("_")[1]
            for i, lang in enumerate(label_set(r[col])):
                out.append(row("native", "dreamsea", "Manuscript", ms,
                               "written_in", "Language", lang,
                               item_no=n, field=col, part=i))
        return out

    # --- wikisource ---------------------------------------------------------

    def wikisource(self, r: dict, table: str, col: str, relation: str
                   ) -> list[dict]:
        self.prepare()
        out = []
        if table == "wikisource_index":
            scan = scan_name(r["title"])
            props = {p: (r[p] or "").strip()
                     for p in ("param_year", "param_publisher",
                               "param_source", "param_address")
                     if stated(r[p])}
            props["title_as_printed"] = r["title"].strip()
            props["dataset"] = "wikisource"
            out.append({"origin": "native", "dataset": "wikisource",
                        "src_label": "Manuscript", "src_name": scan,
                        "relation": None, "tgt_label": None,
                        "tgt_name": None, "props": props})
        elif table == "wikisource_leaf" and relation == "contains":
            scan = scan_name(r["title"])
            out.append(row("native", "wikisource", "Manuscript", scan,
                           "contains", "Text", r["title"].strip(),
                           quality_level=r["quality_level"], field="title"))
        return out

    # --- wikidata -----------------------------------------------------------

    def wikidata(self, r: dict, col: str, relation: str) -> list[dict]:
        out = []
        if relation == "contains" and stated(r[col]):
            out.append(row("native", "wikidata", "Manuscript", r["qid"],
                           "contains", "Text", r[col].strip(),
                           field=col))
        elif relation is None:  # the manuscript itself
            props = {"dataset": "wikidata"}
            if stated(r["label_en"]):
                props["title_as_printed"] = r["label_en"].strip()
            if stated(r["description_en"]):
                props["description_en"] = r["description_en"].strip()
            out.append({"origin": "native", "dataset": "wikidata",
                        "src_label": "Manuscript", "src_name": r["qid"],
                        "relation": None, "tgt_label": None,
                        "tgt_name": None, "props": props})
        return out

    # --- gazetteer ----------------------------------------------------------

    def gazetteer(self, rows: list[dict], label_col: str, kind: str
                  ) -> list[dict]:
        out = []
        by_label = unique_labels(rows, label_col)
        for label, grp in sorted(by_label.items()):
            ids = "; ".join(sorted({g["wikidata_id"] for g in grp
                                    if stated(g["wikidata_id"])}))
            uris = "; ".join(sorted({g["uri"] for g in grp
                                     if stated(g["uri"])}))
            props = {"dataset": "kb-gazetteer"}
            if ids:
                props["wikidata_ids"] = ids
            if uris:
                props["gazetteer_uri"] = uris
            out.append({"origin": "native", "dataset": "kb-gazetteer",
                        "src_label": kind, "src_name": label.strip(),
                        "relation": None, "tgt_label": None,
                        "tgt_name": None, "props": props})
        return out


def scan_name(title: str) -> str:
    """The scan's file name, per docs/fields.md N-ws-join."""
    import re
    t = re.sub(r"^(Indéks:|Indeks:|Kaca:|Halaman:|Page:|Index:)", "", title)
    t = re.sub(r"/\d+$", "", t)
    return t.strip()


def rows() -> list[dict]:
    """Every native row, deterministic order."""
    e = Emitter()
    e.prepare()
    out: list[dict] = []

    with open(config.NORMALIZED / "bl_record.csv", encoding="utf-8",
              newline="") as f:
        for r in csv.DictReader(f):
            ms = r["shelfmark"]
            props = {"dataset": "british-library", "table": "bl_record"}
            if stated(r["title"]):
                props["title_as_printed"] = r["title"].strip()
            if stated(r["date_range"]):
                props["date_range"] = r["date_range"].strip()
            out.append({"origin": "native", "dataset": "british-library",
                        "src_label": "Manuscript", "src_name": ms,
                        "relation": None, "tgt_label": None,
                        "tgt_name": None, "props": props})
            for col, relation in (("collection_area", "held_by"),
                                  ("place_of_origin", "originated_in"),
                                  ("language", "written_in"),
                                  ("languages", "written_in"),
                                  ("script", "in_script")):
                for x in e.bl_record(r, col, relation):
                    x["props"]["table"] = "bl_record"
                    out.append(x)

    with open(config.NORMALIZED / "dreamsea_detail.csv", encoding="utf-8",
              newline="") as f:
        for r in csv.DictReader(f):
            ms = f"DREAMSEA msid {r['msid']}"
            props = {"dataset": "dreamsea", "table": "dreamsea_detail"}
            if stated(r["shelfmark"]):
                props["shelfmark"] = r["shelfmark"].strip()
            out.append({"origin": "native", "dataset": "dreamsea",
                        "src_label": "Manuscript", "src_name": ms,
                        "relation": None, "tgt_label": None,
                        "tgt_name": None, "props": props})
            for col, relation in (("copyist", "copied_by"),
                                  ("sponsor", "sponsored_by"),
                                  ("place_of_copying", "copied_at"),
                                  ("name_of_collection", "held_by"),
                                  ("institution", "held_by"),
                                  ("city_province", "located_at"),
                                  ("country", "located_at"),
                                  ("script", "in_script")):
                for x in e.dreamsea_detail(r, col, relation):
                    x["props"]["table"] = "dreamsea_detail"
                    out.append(x)
            for n in range(1, 11):
                for p in ("english", "native", "roman"):
                    col = f"item_{n}_title_in_{p}_script"
                    for x in e.dreamsea_detail(r, col, "contains"):
                        x["props"]["table"] = "dreamsea_detail"
                        out.append(x)
                col = f"item_{n}_author"
                for x in e.dreamsea_detail(r, col, "authored_by"):
                    x["props"]["table"] = "dreamsea_detail"
                    out.append(x)
                col = f"item_{n}_language"
                for x in e.dreamsea_detail(r, col, "written_in"):
                    x["props"]["table"] = "dreamsea_detail"
                    out.append(x)

    with open(config.NORMALIZED / "wikisource_index.csv", encoding="utf-8",
              newline="") as f:
        for r in csv.DictReader(f):
            out.extend(e.wikisource(r, "wikisource_index", "title", None))
    with open(config.NORMALIZED / "wikisource_leaf.csv", encoding="utf-8",
              newline="") as f:
        for r in csv.DictReader(f):
            for x in e.wikisource(r, "wikisource_leaf", "title", "contains"):
                x["props"]["table"] = "wikisource_leaf"
                out.append(x)

    with open(config.NORMALIZED / "wikidata_palmleaf.csv", encoding="utf-8",
              newline="") as f:
        for r in csv.DictReader(f):
            for x in e.wikidata(r, "label_en", "contains"):
                x["props"]["table"] = "wikidata_palmleaf"
                out.append(x)

    with open(config.NORMALIZED / "kb_place.csv", encoding="utf-8",
              newline="") as f:
        out.extend(e.gazetteer(list(csv.DictReader(f)), "label", "Place"))
    with open(config.NORMALIZED / "kb_organisation.csv", encoding="utf-8",
              newline="") as f:
        out.extend(e.gazetteer(list(csv.DictReader(f)), "label", "Collection"))

    return out


def main(argv=None) -> int:
    rs = rows()
    rels: dict[str, int] = {}
    for r in rs:
        if r["relation"]:
            rels[r["relation"]] = rels.get(r["relation"], 0) + 1
    print(f"native: {len(rs)} rows "
          f"({', '.join(f'{k}: {n}' for k, n in sorted(rels.items()))})")
    return 0
