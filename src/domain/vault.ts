/**
 * The projection's core: rows in; one node identity per (label,
 * name); relations carry their evidence as properties. Every
 * relation target is a row in a node file (kolofon/001 R11), so the
 * import names a node for every target.
 *
 * The nine labels are the layered model's (ontology.yaml). A relation
 * type may carry two endpoint shapes — READ_FROM runs Record to Table
 * and Page to Table — so the relationship files group by shape, one
 * file per (type, from, to), and the import takes the same type flag
 * once per file.
 *
 * The CSV text is QUOTE_MINIMAL quoting, `\n` terminator, sorted
 * names and columns, `; `-joined property sets.
 */
import { canonicalJson, cmpStr } from "./json.ts"
import type { PropValue, Row } from "./rows.ts"

export const LABELS: ReadonlyArray<string> = [
  "Dataset", "Table", "Record", "Page", "Colophon", "Publication",
  "Mention", "Name", "Term"
]

/** columns with a type; every other column reads as string */
export const COLUMN_TYPES: Readonly<Record<string, string>> = {
  rows: "int",
  start: "int",
  end: "int",
  text_bytes: "int",
  slot: "int",
  confidence: "float"
}

/** project.cell: one CSV cell. null means absent; the import drops it. */
export const cell = (v: PropValue): string => {
  if (v === null) return ""
  if (typeof v === "string") return v
  return String(v)
}

export interface EdgeEntry {
  readonly sl: string; readonly sn: string; readonly rel: string
  readonly tl: string; readonly tn: string
  readonly props: { readonly [k: string]: PropValue }
}

type PropSet = Map<string, Set<string>>

export class Vault {
  /** label -> name -> prop key -> the set of values seen */
  readonly nodes: Map<string, Map<string, PropSet>> = new Map()
  /** (sl, sn, rel, tl, tn) -> the props, in arrival order */
  readonly edges: Map<string, Array<EdgeEntry>> = new Map()

  node(
    label: string,
    name: string,
    props?: { readonly [k: string]: PropValue }
  ): void {
    let names = this.nodes.get(label)
    if (names === undefined) {
      names = new Map()
      this.nodes.set(label, names)
    }
    let slot = names.get(name)
    if (slot === undefined) {
      slot = new Map()
      names.set(name, slot)
    }
    for (const [k, v] of Object.entries(props ?? {})) {
      if (v === null || v === "") continue
      let values = slot.get(k)
      if (values === undefined) {
        values = new Set()
        slot.set(k, values)
      }
      values.add(typeof v === "string" ? v : canonicalJson(v))
    }
  }

  add(r: Row): void {
    // A node note carries the node's properties; an edge row carries
    // the relation's evidence, which never lands on a node. Two
    // datasets writing one string meet on the one Name node; nothing
    // merges.
    if (r.relation === null) {
      this.node(r.src_label, r.src_name, r.props)
      return
    }
    this.node(r.src_label, r.src_name)
    this.node(r.tgt_label!, r.tgt_name!)
    const key = [r.src_label, r.src_name, r.relation, r.tgt_label, r.tgt_name].join("\u0000")
    const entries = this.edges.get(key)
    const entry = {
      sl: r.src_label, sn: r.src_name, rel: r.relation,
      tl: r.tgt_label!, tn: r.tgt_name!, props: r.props
    }
    if (entries === undefined) this.edges.set(key, [entry])
    else entries.push(entry)
  }
}

/** Python's csv.writer(QUOTE_MINIMAL, lineterminator="\n") for one row. */
export const csvLine = (fields: ReadonlyArray<string>): string =>
  fields.map((f) => /[,\n"]/.test(f) ? `"${f.replace(/"/g, '""')}"` : f).join(",")

export interface ImportFile {
  /** the label or type the import flags name */
  readonly label: string
  /** the file's own name, unique per node label and per shape */
  readonly file: string
  readonly text: string
}

export interface Projection {
  /** node files, in LABELS order */
  readonly nodeFiles: Array<ImportFile>
  /** relationship files, one per (type, from, to), sorted */
  readonly relFiles: Array<ImportFile>
  readonly nodeCounts: Record<string, number>
  /** the counts per relationship type, every shape summed */
  readonly edgeCounts: Record<string, number>
}

export const project = (v: Vault): Projection => {
  const nodeFiles: Array<ImportFile> = []
  const nodeCounts: Record<string, number> = {}
  for (const label of LABELS) {
    const names = v.nodes.get(label)
    if (names === undefined || names.size === 0) continue
    const sortedNames = Array.from(names.keys()).sort(cmpStr)
    const cols = Array.from(new Set(
      sortedNames.flatMap((n) => Array.from(names.get(n)!.keys()))
    )).sort(cmpStr)
    const lines: Array<string> = []
    lines.push(csvLine([
      `name:ID(${label})`,
      ...cols.map((c) => `${c}:${COLUMN_TYPES[c] ?? "string"}`)
    ]))
    for (const n of sortedNames) {
      const props = names.get(n)!
      lines.push(csvLine([
        n,
        ...cols.map((c) => {
          const values = props.get(c)
          if (values === undefined) return ""
          return Array.from(values).sort(cmpStr).join("; ")
        })
      ]))
    }
    nodeFiles.push({ label, file: label, text: lines.join("\n") + "\n" })
    nodeCounts[label] = sortedNames.length
  }

  // group entries by shape — one file per (type, from-label, to-label) —
  // ordered by their (sl, sn, tl, tn) inside the shape
  const byShape = new Map<string, Array<EdgeEntry>>()
  const keys = Array.from(v.edges.keys()).sort(cmpStr)
  for (const key of keys) {
    for (const entry of v.edges.get(key)!) {
      const shape = [entry.rel, entry.sl, entry.tl].join("\u0000")
      const group = byShape.get(shape)
      if (group === undefined) byShape.set(shape, [entry])
      else group.push(entry)
    }
  }

  const relFiles: Array<ImportFile> = []
  const edgeCounts: Record<string, number> = {}
  const shapes = Array.from(byShape.keys()).sort(cmpStr)
  for (const shape of shapes) {
    const rows = byShape.get(shape)!
    const cols = Array.from(new Set(
      rows.flatMap((e) =>
        Object.keys(e.props).filter(
          (k) => e.props[k] !== null && e.props[k] !== ""
        )
      )
    )).sort(cmpStr)
    const sl = rows[0]!.sl
    const tl = rows[0]!.tl
    const rel = rows[0]!.rel
    const lines: Array<string> = []
    lines.push(csvLine([
      `:START_ID(${sl})`,
      `:END_ID(${tl})`,
      ...cols.map((c) => `${c}:${COLUMN_TYPES[c] ?? "string"}`)
    ]))
    for (const e of rows) {
      lines.push(csvLine([
        e.sn,
        e.tn,
        ...cols.map((c) => {
          const v = e.props[c]
          return v === undefined ? "" : cell(v === undefined ? null : v)
        })
      ]))
    }
    relFiles.push({
      label: rel,
      file: `${rel}.${sl}.${tl}`,
      text: lines.join("\n") + "\n"
    })
    edgeCounts[rel] = (edgeCounts[rel] ?? 0) + rows.length
  }

  return { nodeFiles, relFiles, nodeCounts, edgeCounts }
}
