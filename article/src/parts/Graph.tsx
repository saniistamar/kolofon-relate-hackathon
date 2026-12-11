import { graph, shortName, type GraphEdge, type GraphNode } from "../graph"
import { archiveOf } from "../display"
import { useQuestion } from "../data"
import type { Row } from "../types"

export interface GraphProps {
  /** The baked question whose rows are drawn. */
  readonly query: string
  /** The column the lines start from. Records, or anything with a prefix. */
  readonly from: string
  /** The column the lines reach. */
  readonly to: string
  /** A column whose count captions the target node. */
  readonly count?: string
  /** A column whose text captions the target node, as it stands. */
  readonly caption?: string
  /** A column whose value names the line. */
  readonly kind?: string
  /** Targets ringed in vermilion. */
  readonly red?: readonly string[]
  /** Targets drawn solid: collectors, against open place names. */
  readonly filled?: readonly string[]
  /** Mark every record: "gift" rings it, "red" rings it in vermilion. */
  readonly records?: "gift" | "red"
  /** Draw every line dotted: an inference, not a field. */
  readonly lead?: boolean
  /** Keep the first N targets only, so a drawing stays legible. */
  readonly limit?: number
  readonly legend?: boolean
  readonly aria?: string
}

export function recordsWord(value: string): string {
  const n = Number(value)
  return Number.isFinite(n) ? `${n} record${n === 1 ? "" : "s"}` : value
}

function captionOf(value: Row[string] | undefined): string | undefined {
  if (value === null || value === undefined) return undefined
  if (Array.isArray(value)) {
    const parts = value.filter((part) => part !== null).map((part) => String(part))
    return parts.length === 0 ? undefined : parts.join(" · ")
  }
  return String(value)
}

/* A graph of two columns: the records on the left, what their sentences
   name on the right. Most chapters draw this; a graph that needs a third
   column, a break or a cloud is its own component, built on the same
   drawing (src/graph.tsx). */
export function Graph({
  query,
  from,
  to,
  count,
  caption,
  kind,
  red = [],
  filled = [],
  records,
  lead,
  limit,
  legend,
  aria,
}: GraphProps) {
  const rows = useQuestion(query).rows
  const starts: Array<string> = []
  const ends: Array<string> = []
  const captions = new Map<string, string>()
  const origins = new Map<string, string>()
  const edges: Array<GraphEdge> = []

  for (const row of rows) {
    const target = row[to]
    if (typeof target !== "string" || target.length === 0) continue
    let captionText = count === undefined ? undefined : row[count]
    let text = captionText === undefined ? undefined : recordsWord(String(captionText))
    if (text === undefined && caption !== undefined) text = captionOf(row[caption])
    if (!ends.includes(target)) {
      if (limit !== undefined && ends.length >= limit) continue
      ends.push(target)
      if (text !== undefined) captions.set(target, text)
    }
    const source = row[from]
    const sources = Array.isArray(source) ? source : [source]
    for (const one of sources) {
      if (typeof one !== "string" || one.length === 0) continue
      if (!starts.includes(one)) starts.push(one)
      const label = kind === undefined ? undefined : row[kind]
      edges.push({
        from: shortName(one),
        to: target,
        ...(typeof label === "string" && label.length > 0 ? { kind: label } : {}),
        ...(lead === true ? { lead: true } : {}),
      })
      /* A record is named by the archive it came from, so that the reader
         never meets a shelfmark alone. */
      const origin = archiveOf(one)
      if (origin.length > 0 && !origins.has(shortName(one))) origins.set(shortName(one), origin)
    }
  }

  const nodes: Array<GraphNode> = [
    ...starts.map((record) => ({
      id: shortName(record),
      layer: 0,
      ...(records === undefined ? {} : { mark: records }),
      ...(origins.has(shortName(record)) ? { origin: origins.get(shortName(record)) ?? "" } : {}),
    })),
    ...ends.map((name) => ({
      id: name,
      layer: 1,
      ...(red.includes(name) ? { mark: "red" as const } : {}),
      ...(filled.includes(name) ? { fill: "#211e18" } : {}),
      ...(captions.has(name) ? { note: captions.get(name) ?? "" } : {}),
    })),
  ]

  return graph({
    nodes,
    edges,
    ...(kind === undefined ? {} : { labelEdges: true }),
    ...(legend === true ? { legend: true } : {}),
    aria: aria ?? "the records, and the names their sentences carry",
  })
}
