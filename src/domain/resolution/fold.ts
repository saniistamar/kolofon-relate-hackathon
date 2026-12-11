/**
 * The fold (checkpoint 04, 6.1).
 *
 * Reads. The strings of the store. Of the properties it needs only
 * this: that both strings are of one label, a Name, and that the
 * reach (5.3) can rank them.
 *
 * Rule. The fold gives every string a key. Two strings fold to one
 * key when they are equal after four operations, and after no other:
 * case is folded; a combining mark is dropped where its base letter
 * is Latin, and kept where the base is of another script (a fold that
 * strips every mark joins different words in Thai, Lao and Arabic —
 * the refusal checkpoint 04 records in its limits); the ASCII full
 * stop is dropped; runs of whitespace become one space. For every key
 * that two strings or more share, each string takes FOLDS_TO to the
 * string that the reach (5.3) ranks first. Where the reach is equal,
 * the order of the alphabet decides, so that two builds give the same
 * store.
 *
 * Writes. FOLDS_TO, Name to Name (item 55: a title is a Name).
 *
 * A heuristic merges nothing: the count of every label is the same
 * before and after it runs.
 */
import { cmpStr } from "../json.ts"
import type { Row } from "../rows.ts"
import { foldKey, type GraphView } from "./graph.ts"

export interface FoldResult {
  readonly heuristic: string
  readonly rows: Array<Row>
  readonly resolved: Array<{ readonly from: string; readonly to: string; readonly basis: string }>
  readonly parameters: { readonly [k: string]: string | number | ReadonlyArray<string> }
}

export const HEURISTIC = "fold"

export const foldLeads = (graph: GraphView): FoldResult => {
  const rows: Array<Row> = []
  const resolved: Array<{ from: string; to: string; basis: string }> = []

  // the fold groups, over every Name the layers wrote
  const groups = new Map<string, Array<string>>()
  const keys = Array.from(graph.names.keys()).sort(cmpStr)
  for (const name of keys) {
    const key = foldKey(name)
    const held = groups.get(key)
    if (held === undefined) groups.set(key, [name])
    else held.push(name)
  }

  for (const [key, members] of groups) {
    if (members.length < 2) continue
    // the reach (5.3) ranks first; where equal, the alphabet decides
    const ranked = [...members].sort((a, b) => {
      const da = graph.names.get(a)?.records.size ?? 0
      const db = graph.names.get(b)?.records.size ?? 0
      if (da !== db) return db - da
      return cmpStr(a, b)
    })
    const top = ranked[0]!
    for (const m of ranked.slice(1)) {
      resolved.push({ from: m, to: top, basis: key })
    }
  }

  resolved.sort((a, b) =>
    a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1 : a.to > b.to ? 1 : 0
  )
  for (const r of resolved) {
    rows.push({
      origin: "resolved",
      dataset: graph.datasetOf(r.from),
      src_label: "Name",
      src_name: r.from,
      relation: "FOLDS_TO",
      tgt_label: "Name",
      tgt_name: r.to,
      props: { heuristic: HEURISTIC, basis: r.basis }
    })
  }

  return {
    heuristic: HEURISTIC,
    rows,
    resolved,
    parameters: {
      marks: "case, the combining marks of Latin letters, the ASCII full stop, runs of whitespace",
      refused: "a mark is kept where its base letter is not Latin"
    }
  }
}
