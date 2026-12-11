/**
 * The native rows of the layered model: layer 0, the raw datasets,
 * and layer 1, the structure. The register of the fields is
 * checkpoint 01, 4.7, as changed by checkpoint 03, 5.3, and items 32
 * to 36 and 49; the properties of each label are checkpoint 03, 3.4.
 *
 * Layer 0 emits Dataset, Table, TABLE_OF and READ_FROM from
 * MANIFEST.json — the tables as they are, no interpretation. A row is
 * a locator on READ_FROM, never a node.
 *
 * Layer 1 emits the records, pages, colophons, publications and names
 * of the register. Every layer-1 relation carries `origin` and
 * `field`; a relation fed by an item of a record carries its `slot`;
 * a located relation carries its `level`; CONTAINS carries
 * `script_as_written`; CALLED carries `table` and `row`, because it
 * does not start at a Record.
 *
 * The divider of a list: the Library and Wikidata divide on a newline
 * or a bar; DREAMSEA divides on a semicolon, and the comma divides as
 * well in item_N_language and nowhere else (item 36). A property
 * carries the cell as printed; a value that becomes a node is divided
 * where the dataset marks a list. "Anonymous" means not stated, in
 * copyist, in sponsor, in item_N_author and in place_of_copying.
 *
 * Layer 1 does no entity resolution between datasets and stops at the
 * sentence: datasets touch only on strings, and two spellings are two
 * Names. MENTIONS, HAS_STRING and INTERPRETED_AS are declared in
 * ontology.yaml; the interpretation step writes their rows.
 */
import type { Manifest } from "./manifest.ts"
import type { PropValue, Row } from "./rows.ts"

export type Table = ReadonlyArray<{ readonly [col: string]: string }>

/** The tables the emitters read. The three tables no emitter reads
 * (bl_field, dreamsea_field_map, kb_organisation) stand in layer 0
 * through MANIFEST.json alone; kb_organisation is not projected until
 * a question needs it (checkpoint 01, item 13). */
export interface Tables {
  readonly bl_record: Table
  readonly dreamsea_listing: Table
  readonly dreamsea_detail: Table
  readonly wikisource_index: Table
  readonly wikisource_leaf: Table
  readonly wikidata_palmleaf: Table
  readonly kb_place: Table
}

const col = (r: { readonly [c: string]: string }, name: string): string =>
  r[name] ?? ""

export const statedValue = (v: string | undefined): boolean => {
  if (v === undefined) return false
  return !["", "anonymous", "none", "n/a", "-"].includes(
    v.trim().toLowerCase()
  )
}

/** The Library and Wikidata divide a list on a newline or a bar. */
export const barSet = (values: string): Array<string> => {
  const parts = (values ?? "")
    .replace(/\r/g, "")
    .replace(/\|/g, "\n")
    .split("\n")
    .map((p) => p.trim())
  return parts.filter((p) => statedValue(p))
}

/** DREAMSEA divides a list on the semicolon; the comma divides as
 * well only in item_N_language (item 36). */
export const dreamseaSet = (values: string, commaToo = false): Array<string> => {
  let marked = (values ?? "").replace(/;/g, "\n")
  if (commaToo) marked = marked.replace(/,/g, "\n")
  return marked.split("\n").map((p) => p.trim()).filter((p) => statedValue(p))
}

/** The scan's file name, per docs/fields.md N-ws-join. */
export const scanName = (title: string): string => {
  let t = title.replace(/^(Indéks:|Indeks:|Kaca:|Halaman:|Page:|Index:)/, "")
  t = t.replace(/\/\d+$/, "")
  return t.trim()
}

/**
 * Item 33: the index parameters are projected on a page only when
 * param_title fits the scan name of that page. The rule of E12: the
 * first 14 characters of param_title, in lower case, looked for in
 * the scan name without its prefix and its extension.
 */
export const paramTitleFits = (paramTitle: string, scan: string): boolean => {
  const pt = paramTitle.trim().toLowerCase()
  if (pt === "") return false
  const base = scan.replace(/\.(pdf|jpg|djvu)$/i, "").toLowerCase()
  return base.includes(pt.slice(0, 14))
}

/** A four-digit year from 1500 to 2029, alone in its run (item 35). */
const holdsYear = (value: string): boolean =>
  /(?<!\d)(1[5-9]\d{2}|20[0-2]\d)(?!\d)/.test(value)

const rawRow = (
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

/** A node note: the props become the node's properties. */
const node = (
  label: string,
  name: string,
  props: { readonly [k: string]: PropValue },
  dataset: string
): Row => rawRow("native", dataset, label, name, null, null, null, props)

/** A relation row with its evidence already on it (checkpoint 03, 3.4:
 *  every relation of layer 1 carries origin and field). */
const rel = (
  dataset: string,
  srcLabel: string,
  srcName: string,
  relation: string,
  tgtLabel: string,
  tgtName: string,
  field: string,
  more: { readonly [k: string]: PropValue } = {}
): Row => rawRow("native", dataset, srcLabel, srcName, relation, tgtLabel, tgtName, {
  origin: "native",
  field,
  ...more
})

export const nativeRows = (t: Tables, m: Manifest): Array<Row> => {
  const out: Array<Row> = []
  layer0(m, out)
  britishLibrary(t.bl_record, out)
  dreamsea(t.dreamsea_detail, t.dreamsea_listing, out)
  wikisource(t.wikisource_index, t.wikisource_leaf, out)
  wikidata(t.wikidata_palmleaf, out)
  gazetteer(t.kb_place, out)
  return out
}

// --- layer 0: the raw datasets ---------------------------------------------

const layer0 = (m: Manifest, out: Array<Row>): void => {
  for (const d of m.datasets) {
    out.push(node("Dataset", d.name, { licence: d.licence }, d.name))
  }
  for (const t of m.tables) {
    const name = `${t.dataset}:${t.table}`
    out.push(node("Table", name, {
      rows: t.rows,
      sha256: t.sha256,
      licence: t.licence,
      file: t.file
    }, t.dataset))
    out.push(rawRow("native", t.dataset, "Table", name, "TABLE_OF", "Dataset", t.dataset))
  }
}

// --- layer 1: the British Library ------------------------------------------

const britishLibrary = (rows: Table, out: Array<Row>): void => {
  for (const r of rows) {
    const ref = col(r, "reference").trim()
    if (!statedValue(ref)) continue
    const key = `british-library:${ref}`
    const props: { [k: string]: PropValue } = {}
    for (const p of [
      "date_range", "start_date", "end_date", "era", "extent",
      "physical_characteristics", "type_of_record"
    ]) {
      if (statedValue(col(r, p))) props[p] = col(r, p).trim()
    }
    out.push(node("Record", key, props, "british-library"))
    out.push(rawRow("native", "british-library", "Record", key, "READ_FROM",
      "Table", "british-library:bl_record", { row: ref }))
    out.push(rel("british-library", "Record", key, "IDENTIFIED_BY", "Name", ref, "reference"))
    if (statedValue(col(r, "title"))) {
      out.push(rel("british-library", "Record", key, "TITLED", "Name",
        col(r, "title").trim(), "title"))
    }
    for (const column of ["language", "languages"]) {
      for (const part of barSet(col(r, column))) {
        out.push(rel("british-library", "Record", key, "WRITTEN_IN", "Name", part, column))
      }
    }
    for (const part of barSet(col(r, "script"))) {
      out.push(rel("british-library", "Record", key, "IN_SCRIPT", "Name", part, "script"))
    }
    if (statedValue(col(r, "place_of_origin"))) {
      out.push(rel("british-library", "Record", key, "ORIGINATED_IN", "Name",
        col(r, "place_of_origin").trim(), "place_of_origin"))
    }
    for (const column of [
      "ancestor", "ancestor_title", "hierarchy", "collection_area",
      "project_collections", "sets"
    ]) {
      for (const part of barSet(col(r, column))) {
        out.push(rel("british-library", "Record", key, "IN_COLLECTION", "Name", part, column))
      }
    }
    for (const line of barSet(col(r, "publications_about_described_materials"))) {
      out.push(rel("british-library", "Record", key, "DESCRIBED_IN", "Publication", line,
        "publications_about_described_materials"))
    }
    for (const column of ["related_names", "related_places"]) {
      for (const part of barSet(col(r, column))) {
        out.push(rel("british-library", "Record", key, "RELATED_TO", "Name", part, column))
      }
    }
    for (const part of barSet(col(r, "exhibitions"))) {
      out.push(rel("british-library", "Record", key, "EXHIBITED_IN", "Name", part, "exhibitions"))
    }
  }
}

// --- layer 1: DREAMSEA -------------------------------------------------------

const dreamsea = (rows: Table, listing: Table, out: Array<Row>): void => {
  // a DREAMSEA Record comes from dreamsea_detail by msid and from
  // dreamsea_listing by ds_no (checkpoint 01, 3.3)
  const dsNo = new Map<string, string>()
  for (const r of listing) {
    const msid = col(r, "msid").trim()
    const no = col(r, "ds_no").trim()
    if (statedValue(msid) && statedValue(no)) dsNo.set(msid, no)
  }

  for (const r of rows) {
    const msid = col(r, "msid").trim()
    if (!statedValue(msid)) continue
    const key = `dreamsea:${msid}`
    const props: { [k: string]: PropValue } = {}
    const put = (prop: string, column: string): void => {
      if (statedValue(col(r, column))) props[prop] = col(r, column).trim()
    }
    put("copied_on_gregorian", "copying_date_in_gregorian")
    put("copied_on_native", "copying_date_in_native_date")
    put("date_begin", "begin_year_date")
    put("date_end", "end_year_date")
    put("shelfmark", "shelfmark")
    put("project_no", "dreamsea_project_no")
    put("support", "writing_support")
    put("pages", "number_of_pages")
    put("condition", "manuscript_condition")
    put("illumination", "illumination")
    put("illustration", "illustration")
    put("rubrication", "rubrication")
    put("watermark", "watermark")
    put("binding", "binding")
    put("manuscript_cover", "manuscript_cover")
    put("countermark", "countermark")
    put("manuscript_cover_dimension", "manuscript_cover_dimension")
    put("manuscript_paper_dimension", "manuscript_paper_dimension")
    put("text_block_dimension", "text_block_dimension")
    put("current_status", "current_status")
    // catalog_reference: a value that holds a four-digit year is a
    // citation and gives DESCRIBED_IN; the rest give a property (item 35)
    const catRef = col(r, "catalog_reference").trim()
    const cites = statedValue(catRef) && holdsYear(catRef)
    if (statedValue(catRef) && !cites) props["catalog_reference"] = catRef
    out.push(node("Record", key, props, "dreamsea"))
    out.push(rawRow("native", "dreamsea", "Record", key, "READ_FROM",
      "Table", "dreamsea:dreamsea_detail", { row: msid }))
    const no = dsNo.get(msid)
    if (no !== undefined) {
      out.push(rawRow("native", "dreamsea", "Record", key, "READ_FROM",
        "Table", "dreamsea:dreamsea_listing", { row: no }))
    }
    out.push(rel("dreamsea", "Record", key, "IDENTIFIED_BY", "Name", msid, "msid"))
    for (const part of dreamseaSet(col(r, "copyist"))) {
      out.push(rel("dreamsea", "Record", key, "COPIED_BY", "Name", part, "copyist"))
    }
    for (const part of dreamseaSet(col(r, "sponsor"))) {
      out.push(rel("dreamsea", "Record", key, "SPONSORED_BY", "Name", part, "sponsor"))
    }
    for (const part of dreamseaSet(col(r, "place_of_copying"))) {
      out.push(rel("dreamsea", "Record", key, "COPIED_AT", "Name", part, "place_of_copying"))
    }
    if (statedValue(col(r, "name_of_collection"))) {
      out.push(rel("dreamsea", "Record", key, "HELD_BY", "Name",
        col(r, "name_of_collection").trim(), "name_of_collection"))
    }
    if (statedValue(col(r, "city_province"))) {
      out.push(rel("dreamsea", "Record", key, "LOCATED_IN", "Name",
        col(r, "city_province").trim(), "city_province", { level: "city_province" }))
    }
    if (statedValue(col(r, "country"))) {
      out.push(rel("dreamsea", "Record", key, "LOCATED_IN", "Name",
        col(r, "country").trim(), "country", { level: "country" }))
    }
    for (const part of dreamseaSet(col(r, "script"))) {
      out.push(rel("dreamsea", "Record", key, "IN_SCRIPT", "Name", part, "script"))
    }
    for (const part of dreamseaSet(col(r, "subject_matter"))) {
      out.push(rel("dreamsea", "Record", key, "HAS_SUBJECT", "Name", part, "subject_matter"))
    }
    for (let n = 1; n <= 10; n++) {
      for (const p of ["english", "native", "roman"]) {
        const column = `item_${n}_title_in_${p}_script`
        if (statedValue(col(r, column))) {
          out.push(rel("dreamsea", "Record", key, "CONTAINS", "Name",
            col(r, column).trim(), column, { slot: n, script_as_written: p }))
        }
      }
      // the comma divides as well in item_N_language, and nowhere else
      for (const part of dreamseaSet(col(r, `item_${n}_language`), true)) {
        out.push(rel("dreamsea", "Record", key, "WRITTEN_IN", "Name", part,
          `item_${n}_language`, { slot: n }))
      }
      for (const part of dreamseaSet(col(r, `item_${n}_author`))) {
        out.push(rel("dreamsea", "Record", key, "AUTHORED_BY", "Name", part,
          `item_${n}_author`, { slot: n }))
      }
    }
    if (statedValue(col(r, "colophon"))) {
      out.push(node("Colophon", key, { text_as_written: col(r, "colophon").trim() }, "dreamsea"))
      out.push(rel("dreamsea", "Record", key, "HAS_COLOPHON", "Colophon", key, "colophon"))
    }
    if (cites) {
      out.push(rel("dreamsea", "Record", key, "DESCRIBED_IN", "Publication", catRef,
        "catalog_reference"))
    }
  }
}

// --- layer 1: the Wikisource -------------------------------------------------

const wikisource = (index: Table, leaves: Table, out: Array<Row>): void => {
  const indexed = new Set<string>()
  for (const r of index) {
    const title = col(r, "title").trim()
    if (!statedValue(title)) continue
    const scan = scanName(title)
    if (!statedValue(scan)) continue
    indexed.add(scan)
    const key = `wikisource:${scan}`
    const props: { [k: string]: PropValue } = {}
    // the index parameters are projected on a trusted page only (item 33)
    if (paramTitleFits(col(r, "param_title"), scan)) {
      putProps(r, props, [
        ["edition_year", "param_year"],
        ["publisher", "param_publisher"],
        ["address", "param_address"],
        ["source", "param_source"]
      ])
      out.push(node("Record", key, props, "wikisource"))
      out.push(rel("wikisource", "Record", key, "TITLED", "Name",
        col(r, "param_title").trim(), "param_title"))
    } else {
      out.push(node("Record", key, props, "wikisource"))
    }
    out.push(rawRow("native", "wikisource", "Record", key, "READ_FROM",
      "Table", "wikisource:wikisource_index", { row: title }))
    out.push(rel("wikisource", "Record", key, "IDENTIFIED_BY", "Name", title, "title"))
  }
  for (const r of leaves) {
    const title = col(r, "title").trim()
    if (!statedValue(title)) continue
    const scan = scanName(title)
    const key = `wikisource:${scan}`
    const pageProps: { [k: string]: PropValue } = {}
    if (statedValue(col(r, "quality_level"))) pageProps["level"] = col(r, "quality_level").trim()
    if (statedValue(col(r, "revision_timestamp"))) {
      pageProps["revised_at"] = col(r, "revision_timestamp").trim()
    }
    const bytes = Number(col(r, "text_bytes").trim())
    if (Number.isInteger(bytes) && col(r, "text_bytes").trim() !== "") {
      pageProps["text_bytes"] = bytes
    }
    // a scan with pages and no index row is a Record, traced by its
    // pages (item 8). Law 1 counts it too: the trace points at the
    // table the leaf rows came from.
    if (!indexed.has(scan)) {
      indexed.add(scan)
      out.push(node("Record", key, {}, "wikisource"))
      out.push(rawRow("native", "wikisource", "Record", key, "READ_FROM",
        "Table", "wikisource:wikisource_leaf", { row: title }))
    }
    out.push(node("Page", title, pageProps, "wikisource"))
    out.push(rel("wikisource", "Record", key, "HAS_PAGE", "Page", title, "title"))
    out.push(rawRow("native", "wikisource", "Page", title, "READ_FROM",
      "Table", "wikisource:wikisource_leaf", { row: title }))
  }
}

const putProps = (
  r: { readonly [c: string]: string },
  props: { [k: string]: PropValue },
  pairs: ReadonlyArray<readonly [string, string]>
): void => {
  for (const [prop, column] of pairs) {
    if (statedValue(col(r, column))) props[prop] = col(r, column).trim()
  }
}

// --- layer 1: Wikidata --------------------------------------------------------

const wikidata = (rows: Table, out: Array<Row>): void => {
  for (const r of rows) {
    const qid = col(r, "qid").trim()
    if (!statedValue(qid)) continue
    const key = `wikidata:${qid}`
    const props: { [k: string]: PropValue } = {}
    putProps(r, props, [
      ["instance_of", "wd_P31"],
      ["inventory_number", "wd_P217"],
      ["length", "wd_P2043"],
      ["pages", "wd_P1104"],
      ["publication_date", "wd_P577"],
      ["inception", "wd_P571"],
      ["description", "description_en"]
    ])
    out.push(node("Record", key, props, "wikidata"))
    out.push(rawRow("native", "wikidata", "Record", key, "READ_FROM",
      "Table", "wikidata:wikidata_palmleaf", { row: qid }))
    out.push(rel("wikidata", "Record", key, "IDENTIFIED_BY", "Name", qid, "qid"))
    // the inventory number feeds IDENTIFIED_BY (item 49)
    for (const part of barSet(col(r, "wd_P217"))) {
      out.push(rel("wikidata", "Record", key, "IDENTIFIED_BY", "Name", part, "wd_P217"))
    }
    if (statedValue(col(r, "label_en"))) {
      out.push(rel("wikidata", "Record", key, "TITLED", "Name",
        col(r, "label_en").trim(), "label_en"))
    }
    for (const part of barSet(col(r, "wd_P1476"))) {
      out.push(rel("wikidata", "Record", key, "TITLED", "Name", part, "wd_P1476"))
    }
    for (const part of barSet(col(r, "aliases_en"))) {
      out.push(rel("wikidata", "Record", key, "TITLED", "Name", part, "aliases_en"))
    }
    for (const part of barSet(col(r, "wd_P195"))) {
      out.push(rel("wikidata", "Record", key, "HELD_BY", "Name", part, "wd_P195"))
    }
    for (const part of barSet(col(r, "wd_P276"))) {
      out.push(rel("wikidata", "Record", key, "LOCATED_IN", "Name", part, "wd_P276"))
    }
    for (const part of barSet(col(r, "wd_P131"))) {
      out.push(rel("wikidata", "Record", key, "LOCATED_IN", "Name", part, "wd_P131",
        { level: "district" }))
    }
    for (const part of barSet(col(r, "wd_P17"))) {
      out.push(rel("wikidata", "Record", key, "LOCATED_IN", "Name", part, "wd_P17",
        { level: "country" }))
    }
    for (const part of barSet(col(r, "wd_P407"))) {
      out.push(rel("wikidata", "Record", key, "WRITTEN_IN", "Name", part, "wd_P407"))
    }
    for (const part of barSet(col(r, "wd_P50"))) {
      out.push(rel("wikidata", "Record", key, "AUTHORED_BY", "Name", part, "wd_P50"))
    }
  }
}

// --- layer 1: the gazetteer ----------------------------------------------------

const gazetteer = (rows: Table, out: Array<Row>): void => {
  for (const r of rows) {
    const id = col(r, "wikidata_id").trim()
    const label = col(r, "label").trim()
    if (!statedValue(id) || !statedValue(label)) continue
    out.push(node("Name", id, {}, "kb-gazetteer"))
    out.push(node("Name", label, {}, "kb-gazetteer"))
    out.push(rel("kb-gazetteer", "Name", id, "CALLED", "Name", label, "label", {
      table: "kb_place",
      row: id
    }))
  }
}
