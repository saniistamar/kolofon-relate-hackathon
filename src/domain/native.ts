/**
 * The native rows: committed tables to relation rows, through the
 * mapping. One emitter per mapped column. `Anonymous` and empty mean
 * not stated; no edge is made from them (docs/fields.md).
 *
 * Row order is the Python `native.rows()` order, byte for byte: the
 * parity oracle compares the sequences, not sets.
 */
import { cmpStr } from "./json.ts"
import type { PropValue, Row } from "./rows.ts"

export type Table = ReadonlyArray<{ readonly [col: string]: string }>

export interface Tables {
  readonly bl_record: Table
  readonly dreamsea_detail: Table
  readonly wikisource_index: Table
  readonly wikisource_leaf: Table
  readonly wikidata_palmleaf: Table
  readonly kb_place: Table
  readonly kb_organisation: Table
}

const col = (r: { readonly [c: string]: string }, name: string): string =>
  r[name] ?? ""

export const statedValue = (v: string | undefined): boolean => {
  if (v === undefined) return false
  return !["", "anonymous", "none", "n/a", "-"].includes(
    v.trim().toLowerCase()
  )
}

const row = (
  origin: string,
  dataset: string,
  src_label: string,
  src_name: string,
  relation: string | null,
  tgt_label: string | null,
  tgt_name: string | null,
  props: { readonly [k: string]: PropValue } = {}
): Row => ({
  origin,
  dataset,
  src_label,
  src_name,
  relation,
  tgt_label,
  tgt_name,
  props
})

/** A column that holds several labels: newlines or pipes. */
export const labelSet = (values: string): Array<string> => {
  const parts = (values ?? "").replace(/\|/g, "\n").split("\n").map((p) => p.trim())
  return parts.filter((p) => statedValue(p))
}

/** The scan's file name, per docs/fields.md N-ws-join. */
export const scanName = (title: string): string => {
  let t = title.replace(/^(Indéks:|Indeks:|Kaca:|Halaman:|Page:|Index:)/, "")
  t = t.replace(/\/\d+$/, "")
  return t.trim()
}

export const nativeRows = (t: Tables): Array<Row> => {
  const out: Array<Row> = []

  // dreamsea's copying dates ride on every dreamsea relation
  const dsDates = new Map<string, { [k: string]: PropValue }>()
  for (const r of t.dreamsea_detail) {
    const dates: { [k: string]: PropValue } = {}
    const gregorian = col(r, "copying_date_in_gregorian").trim()
    const native = col(r, "copying_date_in_native_date").trim()
    if (statedValue(gregorian)) dates["date_gregorian"] = gregorian
    if (statedValue(native)) dates["date_native"] = native
    dsDates.set(col(r, "msid"), dates)
  }

  // --- british library ---------------------------------------------------
  for (const r of t.bl_record) {
    const ms = col(r, "shelfmark")
    const props: { [k: string]: PropValue } = {
      dataset: "british-library",
      table: "bl_record"
    }
    if (statedValue(col(r, "title"))) props["title_as_printed"] = col(r, "title").trim()
    if (statedValue(col(r, "date_range"))) props["date_range"] = col(r, "date_range").trim()
    out.push(row(
      "native", "british-library", "Manuscript", ms, null, null, null, props
    ))
    const mapped: Array<readonly [string, string]> = [
      ["collection_area", "held_by"],
      ["place_of_origin", "originated_in"],
      ["language", "written_in"],
      ["languages", "written_in"],
      ["script", "in_script"]
    ]
    for (const [column, relation] of mapped) {
      for (const x of blRecord(r, column, relation)) {
        (x.props as { [k: string]: PropValue })["table"] = "bl_record"
        out.push(x)
      }
    }
  }

  // --- dreamsea ------------------------------------------------------------
  for (const r of t.dreamsea_detail) {
    const ms = `DREAMSEA msid ${col(r, "msid")}`
    const props: { [k: string]: PropValue } = {
      dataset: "dreamsea",
      table: "dreamsea_detail"
    }
    if (statedValue(col(r, "shelfmark"))) props["shelfmark"] = col(r, "shelfmark").trim()
    out.push(row("native", "dreamsea", "Manuscript", ms, null, null, null, props))
    const mapped: Array<readonly [string, string]> = [
      ["copyist", "copied_by"],
      ["sponsor", "sponsored_by"],
      ["place_of_copying", "copied_at"],
      ["name_of_collection", "held_by"],
      ["institution", "held_by"],
      ["city_province", "located_at"],
      ["country", "located_at"],
      ["script", "in_script"]
    ]
    for (const [column, relation] of mapped) {
      for (const x of dreamseaDetail(r, column, relation, dsDates)) {
        (x.props as { [k: string]: PropValue })["table"] = "dreamsea_detail"
        out.push(x)
      }
    }
    for (let n = 1; n <= 10; n++) {
      for (const p of ["english", "native", "roman"]) {
        const column = `item_${n}_title_in_${p}_script`
        for (const x of dreamseaDetail(r, column, "contains", dsDates)) {
          (x.props as { [k: string]: PropValue })["table"] = "dreamsea_detail"
          out.push(x)
        }
      }
      for (const [column, relation] of [
        [`item_${n}_author`, "authored_by"],
        [`item_${n}_language`, "written_in"]
      ] as Array<readonly [string, string]>) {
        for (const x of dreamseaDetail(r, column, relation, dsDates)) {
          (x.props as { [k: string]: PropValue })["table"] = "dreamsea_detail"
          out.push(x)
        }
      }
    }
  }

  // --- wikisource ----------------------------------------------------------
  for (const r of t.wikisource_index) {
    out.push(...wikisourceIndex(r))
  }
  for (const r of t.wikisource_leaf) {
    for (const x of wikisourceLeaf(r)) {
      (x.props as { [k: string]: PropValue })["table"] = "wikisource_leaf"
      out.push(x)
    }
  }

  // --- wikidata ------------------------------------------------------------
  for (const r of t.wikidata_palmleaf) {
    for (const x of wikidataContains(r)) {
      (x.props as { [k: string]: PropValue })["table"] = "wikidata_palmleaf"
      out.push(x)
    }
  }

  // --- gazetteer -----------------------------------------------------------
  out.push(...gazetteer(t.kb_place, "label", "Place"))
  out.push(...gazetteer(t.kb_organisation, "label", "Collection"))

  return out
}

// --- british library -----------------------------------------------------

const blRecord = (
  r: { readonly [c: string]: string },
  column: string,
  // the mapping's relation; the emitter keys on the column, as Python does
  _relation: string
): Array<Row> => {
  const ms = col(r, "shelfmark")
  const out: Array<Row> = []
  if (column === "collection_area" && statedValue(col(r, column))) {
    out.push(row(
      "native", "british-library", "Manuscript", ms,
      "held_by", "Collection", col(r, column), { field: column }
    ))
  } else if (column === "place_of_origin" && statedValue(col(r, column))) {
    out.push(row(
      "native", "british-library", "Manuscript", ms,
      "originated_in", "Place", col(r, column).trim(), { field: column }
    ))
  } else if (column === "language" || column === "languages") {
    labelSet(col(r, column)).forEach((lang, i) => {
      out.push(row(
        "native", "british-library", "Manuscript", ms,
        "written_in", "Language", lang, { field: column, part: i }
      ))
    })
  } else if (column === "script" && statedValue(col(r, column))) {
    labelSet(col(r, column)).forEach((sc, i) => {
      out.push(row(
        "native", "british-library", "Manuscript", ms,
        "in_script", "Script", sc, { field: column, part: i }
      ))
    })
  }
  return out
}

// --- dreamsea ---------------------------------------------------------------

const dreamseaDetail = (
  r: { readonly [c: string]: string },
  column: string,
  relation: string,
  dsDates: Map<string, { [k: string]: PropValue }>
): Array<Row> => {
  const ms = `DREAMSEA msid ${col(r, "msid")}`
  const dates = dsDates.get(col(r, "msid")) ?? {}
  const out: Array<Row> = []
  if (relation === "copied_by" && statedValue(col(r, column))) {
    out.push(row(
      "native", "dreamsea", "Manuscript", ms,
      "copied_by", "Name", col(r, column).trim(),
      { role: "copyist", field: column, ...dates }
    ))
  } else if (relation === "sponsored_by" && statedValue(col(r, column))) {
    out.push(row(
      "native", "dreamsea", "Manuscript", ms,
      "sponsored_by", "Name", col(r, column).trim(),
      { role: "sponsor", field: column, ...dates }
    ))
  } else if (relation === "copied_at" && statedValue(col(r, column))) {
    out.push(row(
      "native", "dreamsea", "Manuscript", ms,
      "copied_at", "Place", col(r, column).trim(),
      { field: column, ...dates }
    ))
  } else if (relation === "held_by" && statedValue(col(r, column))) {
    out.push(row(
      "native", "dreamsea", "Manuscript", ms,
      "held_by", "Collection", col(r, column).trim(),
      { field: column }
    ))
  } else if (relation === "located_at" && statedValue(col(r, column))) {
    out.push(row(
      "native", "dreamsea", "Manuscript", ms,
      "located_at", "Place", col(r, column).trim(),
      { field: column }
    ))
  } else if (relation === "in_script" && statedValue(col(r, column))) {
    labelSet(col(r, column)).forEach((sc, i) => {
      out.push(row(
        "native", "dreamsea", "Manuscript", ms,
        "in_script", "Script", sc,
        { field: column, part: i }
      ))
    })
  } else if (relation === "authored_by" && statedValue(col(r, column))) {
    // Python: n = col.split("_")[1] — a string, and it stays one
    const n = column.split("_")[1] ?? ""
    out.push(row(
      "native", "dreamsea", "Manuscript", ms,
      "authored_by", "Name", col(r, column).trim(),
      { role: "author", item_no: n, field: column }
    ))
  } else if (relation === "contains") {
    const n = column.split("_")[1] ?? ""
    // Python's rsplit: the last `_`-segment — reproduced as printed
    const variant = column.split("_").slice(-1)[0] ?? ""
    if (statedValue(col(r, column))) {
      out.push(row(
        "native", "dreamsea", "Manuscript", ms,
        "contains", "Text", col(r, column).trim(),
        { item_no: n, script_variant: variant, field: column }
      ))
    }
  } else if (relation === "written_in") {
    const n = column.split("_")[1] ?? ""
    labelSet(col(r, column)).forEach((lang, i) => {
      out.push(row(
        "native", "dreamsea", "Manuscript", ms,
        "written_in", "Language", lang,
        { item_no: n, field: column, part: i }
      ))
    })
  }
  return out
}

// --- wikisource ---------------------------------------------------------

const wikisourceIndex = (r: { readonly [c: string]: string }): Array<Row> => {
  const scan = scanName(col(r, "title"))
  const props: { [k: string]: PropValue } = {}
  for (const p of ["param_year", "param_publisher", "param_source", "param_address"]) {
    const v = col(r, p).trim()
    if (statedValue(v)) props[p] = v
  }
  props["title_as_printed"] = col(r, "title").trim()
  props["dataset"] = "wikisource"
  return [row(
    "native", "wikisource", "Manuscript", scan, null, null, null, props
  )]
}

const wikisourceLeaf = (r: { readonly [c: string]: string }): Array<Row> => {
  const scan = scanName(col(r, "title"))
  return [row(
    "native", "wikisource", "Manuscript", scan,
    "contains", "Text", col(r, "title").trim(),
    { quality_level: col(r, "quality_level"), field: "title" }
  )]
}

// --- wikidata -----------------------------------------------------------

const wikidataContains = (r: { readonly [c: string]: string }): Array<Row> => {
  if (!statedValue(col(r, "label_en"))) return []
  return [row(
    "native", "wikidata", "Manuscript", col(r, "qid"),
    "contains", "Text", col(r, "label_en").trim(),
    { field: "label_en" }
  )]
}

// --- gazetteer ------------------------------------------------------------

const uniqueLabels = (
  rows: Table,
  labelCol: string
): Map<string, Array<{ readonly [c: string]: string }>> => {
  const out = new Map<string, Array<{ readonly [c: string]: string }>>()
  for (const r of rows) {
    const label = col(r, labelCol)
    const group = out.get(label)
    if (group === undefined) out.set(label, [r])
    else group.push(r)
  }
  return out
}

const gazetteer = (
  rows: Table,
  labelCol: string,
  kind: string
): Array<Row> => {
  const out: Array<Row> = []
  const byLabel = uniqueLabels(rows, labelCol)
  const labels = Array.from(byLabel.keys()).sort(cmpStr)
  for (const label of labels) {
    const grp = byLabel.get(label) ?? []
    const ids = Array.from(new Set(
      grp.map((g) => col(g, "wikidata_id")).filter((v) => statedValue(v))
    )).sort(cmpStr).join("; ")
    const uris = Array.from(new Set(
      grp.map((g) => col(g, "uri")).filter((v) => statedValue(v))
    )).sort(cmpStr).join("; ")
    const props: { [k: string]: PropValue } = { dataset: "kb-gazetteer" }
    if (ids.length > 0) props["wikidata_ids"] = ids
    if (uris.length > 0) props["gazetteer_uri"] = uris
    out.push(row(
      "native", "kb-gazetteer", kind, label.trim(), null, null, null, props
    ))
  }
  return out
}
