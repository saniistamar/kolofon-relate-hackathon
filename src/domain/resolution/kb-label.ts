/**
 * The label of the KB (checkpoint 04, 6.6).
 *
 * Reads. A row of the KB (5.7): a Name that an identifier reaches
 * through CALLED, and how many identifiers reach it. The scope is the
 * strings that a reading took as places (5.2).
 *
 * Rule. A string in scope takes a label of the KB when the key of the
 * string equals the key of the label, as printed or after the fold.
 * The label resolves to an identifier only when exactly one
 * identifier reaches it through CALLED. Where several reach it, the
 * lead stops at the label and carries the count of the identifiers.
 *
 * Writes. Nothing new. The label is a Name, FOLDS_TO carries the
 * fold, and CALLED, which is layer 1, carries the identifier. The
 * heuristic is the rule for when an agent may follow CALLED.
 *
 * Refusals (checkpoint 04, section 8): the KB at a distance is
 * refused (item 53) — no candidate by one letter, no consonant
 * skeleton. A common noun is refused where its label answers to
 * several identifiers and nothing comes of it.
 */
import type { Row } from "../rows.ts"
import { foldPlain, type GraphView } from "./graph.ts"

export interface KbLabelResult {
  readonly heuristic: string
  readonly rows: Array<Row>
  readonly resolved: Array<{ readonly value: string; readonly label: string; readonly identifier: string; readonly how: string }>
  readonly stopped: Array<{ readonly value: string; readonly label: string; readonly identifiers: number }>
  readonly refused: Array<{ readonly value: string; readonly reason: string }>
  readonly parameters: { readonly [k: string]: string | number | ReadonlyArray<string> }
}

export const HEURISTIC = "kb_label"

/** the terms a reading gives a place (5.2) */
const PLACE_TERMS: ReadonlySet<string> = new Set(["place", "places", "copied_place"])

export const kbLabel = (graph: GraphView): KbLabelResult => {
  const rows: Array<Row> = []
  const resolved: Array<{ value: string; label: string; identifier: string; how: string }> = []
  const stopped: Array<{ value: string; label: string; identifiers: number }> = []
  const refused: Array<{ value: string; reason: string }> = []

  // the labels of the KB, by the key of the fold
  const byFold = new Map<string, Array<string>>()
  for (const label of graph.called.keys()) {
    const key = foldPlain(label)
    const held = byFold.get(key)
    if (held === undefined) byFold.set(key, [label])
    else held.push(label)
  }

  // the scope: the strings a reading took as places
  const scope = Array.from(graph.names.entries())
    .filter(([, info]) => info.mentions.some((m) => {
      for (const t of m.terms.keys()) {
        if (PLACE_TERMS.has(t)) return true
      }
      return false
    }))
    .map(([name]) => name)
    .sort()

  for (const value of scope) {
    const key = foldPlain(value)
    const exact = graph.called.has(value)
    let label: string | undefined = exact ? value : undefined
    let ambiguous = false
    if (!exact) {
      const held = byFold.get(key)
      if (held !== undefined && held.length === 1) label = held[0]!
      else if (held !== undefined && held.length > 1) ambiguous = true
    }
    if (ambiguous) {
      refused.push({ value, reason: "the fold matches several labels of the KB" })
      continue
    }
    if (label === undefined) {
      refused.push({ value, reason: "not in the KB" })
      continue
    }
    const ids = graph.called.get(label)
    if (ids === undefined) {
      refused.push({ value, reason: "not in the KB" })
      continue
    }
    if (ids.size === 1) {
      resolved.push({
        value,
        label,
        identifier: Array.from(ids)[0]!,
        how: exact ? "a label as printed" : "a label after the fold"
      })
      continue
    }
    stopped.push({ value, label, identifiers: ids.size })
  }

  return {
    heuristic: HEURISTIC,
    rows,
    resolved,
    stopped,
    refused,
    parameters: {
      writes: "nothing; FOLDS_TO carries the fold and CALLED carries the identifier",
      scope_terms: Array.from(PLACE_TERMS).sort(),
      refusals: "the KB at a distance is refused (item 53); several identifiers stop the lead at the label (item 52)"
    }
  }
}
