/**
 * The projection's core: rows in; one node identity per (label,
 * name); relations carry their evidence as properties. Every
 * relation target is a row in a node file (kolofon/001 R11), so the
 * import names a node for every target.
 *
 * The CSV text the Python projection writes is reproduced byte for
 * byte: QUOTE_MINIMAL quoting, `\n` terminator, sorted names and
 * columns, `; `-joined property sets.
 */
import { canonicalJson, cmpStr } from "./json.ts"
import type { PropValue, Row } from "./rows.ts"

export const LABELS: ReadonlyArray<string> = [
  "Manuscript", "Text", "Name", "Place", "Collection", "Language", "Script"
]

/** columns with a type; every other column reads as string */
export const COLUMN_TYPES: Readonly<Record<string, string>> = {
  spanStart: "int",
  spanEnd: "int",
  itemNo: "int",
  part: "int",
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
    // A node is created by the emitter that read it; a Manuscript
    // carries its dataset as a native fact of the table (the four
    // values ontology.yaml allows). Two datasets on one node stay two
    // values in the set, and law 9's one_of refuses the row.
    this.node(
      r.src_label,
      r.src_name,
      r.src_label === "Manuscript" ? { dataset: r.dataset } : undefined
    )
    if (r.relation !== null) {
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
}

/** Python's csv.writer(QUOTE_MINIMAL, lineterminator="\n") for one row. */
export const csvLine = (fields: ReadonlyArray<string>): string =>
  fields.map((f) => /[,\n"]/.test(f) ? `"${f.replace(/"/g, '""')}"` : f).join(",")

export interface ImportFile {
  readonly label: string
  readonly text: string
}

export interface Projection {
  /** node files, in LABELS order */
  readonly nodeFiles: Array<ImportFile>
  /** relationship files, sorted by type */
  readonly relFiles: Array<ImportFile>
  readonly nodeCounts: Record<string, number>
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
    nodeFiles.push({ label, text: lines.join("\n") + "\n" })
    nodeCounts[label] = sortedNames.length
  }

  // group entries by relationship type, ordered by their (sl, sn, tl, tn)
  const byType = new Map<string, Array<EdgeEntry>>()
  const keys = Array.from(v.edges.keys()).sort(cmpStr)
  for (const key of keys) {
    for (const entry of v.edges.get(key)!) {
      const group = byType.get(entry.rel)
      if (group === undefined) byType.set(entry.rel, [entry])
      else group.push(entry)
    }
  }

  const relFiles: Array<ImportFile> = []
  const edgeCounts: Record<string, number> = {}
  const rels = Array.from(byType.keys()).sort(cmpStr)
  for (const rel of rels) {
    const rows = byType.get(rel)!
    const cols = Array.from(new Set(
      rows.flatMap((e) =>
        Object.keys(e.props).filter(
          (k) => e.props[k] !== null && e.props[k] !== ""
        )
      )
    )).sort(cmpStr)
    const sl = rows[0]!.sl
    const tl = rows[0]!.tl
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
    relFiles.push({ label: rel, text: lines.join("\n") + "\n" })
    edgeCounts[rel] = rows.length
  }

  return { nodeFiles, relFiles, nodeCounts, edgeCounts }
}
