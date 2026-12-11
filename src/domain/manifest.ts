/**
 * `data/normalized/MANIFEST.json`: the ten tables, their row counts,
 * their sha256 and their licences. Layer 0 reads nothing else: the
 * Dataset and Table nodes and their properties come from here, so
 * the raw layer is the manifest as it stands.
 *
 * The dataset of a table is fixed by the build (the five datasets of
 * kolofon/001); a dataset's licence is the licence its tables carry,
 * and the parser refuses when they disagree.
 */
import type { Json } from "./json.ts"

export interface TableDef {
  readonly dataset: string
  readonly table: string
  readonly rows: number
  readonly sha256: string
  readonly licence: string
  readonly file: string
}

export interface DatasetDef {
  readonly name: string
  readonly licence: string
}

export interface Manifest {
  readonly datasets: ReadonlyArray<DatasetDef>
  readonly tables: ReadonlyArray<TableDef>
}

/** The five datasets, and the tables each one holds. The two fetched
 *  tables of the stretch (kolofon/004 phase 5 S4, fetched 2026-12-11)
 *  join the Wikidata dataset: the labels the tables lacked, and the
 *  item of Javanese. */
export const DATASETS: ReadonlyArray<{ name: string; tables: ReadonlyArray<string> }> = [
  { name: "british-library", tables: ["bl_record", "bl_field"] },
  { name: "dreamsea", tables: ["dreamsea_listing", "dreamsea_detail", "dreamsea_field_map"] },
  { name: "wikisource", tables: ["wikisource_index", "wikisource_leaf"] },
  {
    name: "wikidata",
    tables: [
      "wikidata_palmleaf",
      "wikidata_labels",
      "wikidata_javanese"
    ]
  },
  { name: "kb-gazetteer", tables: ["kb_place", "kb_organisation"] }
]

const datasetOf = new Map<string, string>()
for (const d of DATASETS) {
  for (const t of d.tables) datasetOf.set(t, d.name)
}

const isObj = (v: Json | undefined): v is { [k: string]: Json } =>
  typeof v === "object" && v !== null && !Array.isArray(v)

export const parseManifest = (text: string): { manifest: Manifest | undefined; failures: Array<string> } => {
  const failures: Array<string> = []
  let raw: Json
  try {
    raw = JSON.parse(text) as Json
  } catch (e) {
    return { manifest: undefined, failures: [`MANIFEST.json does not parse: ${e}`] }
  }
  const tablesRaw = isObj(raw) ? raw["tables"] : undefined
  if (!Array.isArray(tablesRaw)) {
    return { manifest: undefined, failures: ["MANIFEST.json holds no tables"] }
  }
  const tables: Array<TableDef> = []
  const seen = new Set<string>()
  for (const t of tablesRaw) {
    if (!isObj(t)) {
      failures.push("a table entry is not a map")
      continue
    }
    const name = typeof t["table"] === "string" ? t["table"] : ""
    const dataset = datasetOf.get(name)
    if (dataset === undefined) {
      failures.push(`table ${name} belongs to no dataset of the build`)
      continue
    }
    const rows = typeof t["rows"] === "number" ? t["rows"] : Number(t["rows"])
    const sha256 = typeof t["sha256"] === "string" ? t["sha256"] : ""
    const licence = typeof t["licence"] === "string" ? t["licence"] : ""
    const file = typeof t["file"] === "string" ? t["file"] : ""
    if (!Number.isInteger(rows) || sha256 === "" || licence === "" || file === "") {
      failures.push(`table ${name}: rows, sha256, licence or file missing`)
      continue
    }
    if (seen.has(name)) failures.push(`table ${name} appears twice`)
    seen.add(name)
    tables.push({ dataset, table: name, rows, sha256, licence, file })
  }
  for (const [table] of datasetOf) {
    if (!seen.has(table)) failures.push(`table ${table} missing from MANIFEST.json`)
  }
  const datasets: Array<DatasetDef> = []
  for (const d of DATASETS) {
    const licences = new Set(
      tables.filter((t) => t.dataset === d.name).map((t) => t.licence)
    )
    if (licences.size > 1) {
      failures.push(`dataset ${d.name}: its tables carry ${licences.size} licences`)
      continue
    }
    const licence = licences.values().next().value
    if (licence === undefined) {
      failures.push(`dataset ${d.name}: no tables`)
      continue
    }
    datasets.push({ name: d.name, licence })
  }
  if (failures.length > 0) return { manifest: undefined, failures }
  return { manifest: { datasets, tables }, failures }
}
