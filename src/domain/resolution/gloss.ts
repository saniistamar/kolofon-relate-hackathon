/**
 * The gloss (checkpoint 04, 6.4).
 *
 * Reads. One value pairs two strings (5.8): two mentions in one
 * Record and one field, one read `glossed` and one read `gloss`, both
 * from the bracket pattern of layer 2. And, as the anchor, what
 * reaches a string (5.1): whether a read or a column of layer 1
 * names one of the two words anywhere else. The mentions of the
 * bracket pattern do not count as the anchor, and the KB does not
 * count (item 51).
 *
 * Rule. Two mentions in one Record and one field, one read `glossed`
 * and one read `gloss`, resolve to each other when a read or a column
 * of layer 1 names at least one of the two strings at another place.
 * The gloss takes GLOSS_OF the glossed word.
 *
 * A second step follows. When two strings are each the gloss of one
 * and the same word, in one value or in several, the two resolve to
 * each other, under the same anchor, and the one that fewer records
 * name takes VARIANT_OF the other.
 *
 * The repair of the overfitting test (checkpoint 04, 7.1): the
 * heuristic refuses nothing by name — not "[sic]", not a common word.
 * It asks the graph whether the store names one of the two words
 * anywhere else, and the graph answers.
 *
 * Writes. GLOSS_OF, Name to Name. VARIANT_OF for the second step.
 */
import { cmpStr } from "../json.ts"
import type { Row } from "../rows.ts"
import { foldPlain, type GraphView } from "./graph.ts"

export interface GlossResult {
  readonly heuristic: string
  readonly rows: Array<Row>
  readonly resolved: Array<{ readonly gloss: string; readonly glossed: string; readonly basis: string; readonly records: number }>
  readonly variants: Array<{ readonly from: string; readonly to: string; readonly basis: string }>
  readonly refused: Array<{ readonly glossed: string; readonly gloss: string; readonly reason: string }>
  readonly parameters: { readonly [k: string]: string | number | ReadonlyArray<string> }
}

export const HEURISTIC = "gloss"

/** The field text behind a mention: the gap between a glossed word
 *  and its bracket is read, so that the pair is the bracket's own. */
export type TextReader = (record: string, field: string) => string | undefined

export const glossLeads = (graph: GraphView, textOf: TextReader): GlossResult => {
  const rows: Array<Row> = []
  const resolved: Array<{ gloss: string; glossed: string; basis: string; records: number }> = []
  const variants: Array<{ from: string; to: string; basis: string }> = []
  const refused: Array<{ glossed: string; gloss: string; reason: string }> = []

  // 5.1 — the anchor: a read or a column names the word elsewhere.
  // The KB never anchors (item 51).
  const readFold = new Set<string>()
  for (const v of graph.readValues) readFold.add(foldPlain(v))
  const columnFold = new Set<string>()
  for (const [name, info] of graph.names) {
    if (info.rels.size > 0) columnFold.add(foldPlain(name))
  }
  const anchorOf = (word: string): string | undefined => {
    const key = foldPlain(word)
    const byRead = readFold.has(key)
    const byColumn = columnFold.has(key)
    if (byRead && byColumn) return "a read and a column"
    if (byRead) return "a read"
    if (byColumn) return "a column"
    return undefined
  }

  // 5.8 — the pairs: a glossed mention and the gloss mention its own
  // bracket carries — the gloss mention starts at the bracket that
  // follows the word, with whitespace and the bracket between
  const mentionsByRF = new Map<string, Array<{ readonly name: string; readonly start: number; readonly end: number; readonly terms: ReadonlySet<string> }>>()
  for (const [name, info] of graph.names) {
    for (const m of info.mentions) {
      if (m.record === "") continue
      const key = `${m.record}|${m.field}`
      const held = mentionsByRF.get(key)
      const entry = { name, start: m.start, end: m.end, terms: new Set(m.terms.keys()) }
      if (held === undefined) mentionsByRF.set(key, [entry])
      else held.push(entry)
    }
  }
  const pairs = new Map<string, Set<string>>() // key: glossed\u0000gloss -> records
  for (const [rf, entries] of mentionsByRF) {
    const sep = rf.indexOf("|")
    const record = rf.slice(0, sep)
    const field = rf.slice(sep + 1)
    const text = textOf(record, field)
    if (text === undefined) continue
    const glossed = entries.filter((e) => e.terms.has("glossed")).sort((a, b) => a.start - b.start)
    const gloss = entries.filter((e) => e.terms.has("gloss")).sort((a, b) => a.start - b.start)
    for (const g of glossed) {
      // the first gloss mention that starts after the word, with only
      // whitespace and the opening bracket between
      const next = gloss.find((gl) => gl.start > g.end)
      if (next === undefined || next.start <= g.end) continue
      if (g.name === next.name) continue
      const gap = text.slice(g.end, next.start)
      if (!/^[\s]*\[$/u.test(gap)) continue
      const key = `${g.name}\u0000${next.name}`
      const records = pairs.get(key)
      if (records === undefined) pairs.set(key, new Set([record]))
      else records.add(record)
    }
  }

  const sortedKeys = Array.from(pairs.keys()).sort(cmpStr)
  const glossesOfWord = new Map<string, Array<string>>()
  for (const key of sortedKeys) {
    const [glossed, gloss] = key.split("\u0000") as [string, string]
    const records = pairs.get(key)!
    const anchoredBy = anchorOf(glossed) ?? undefined
    const glossAnchor = anchorOf(gloss)
    const anchor = anchoredBy ?? glossAnchor
    if (anchor === undefined) {
      refused.push({
        glossed,
        gloss,
        reason: "neither word is named by a read or a column elsewhere"
      })
      continue
    }
    const basis = `anchor: ${anchoredBy !== undefined ? glossed : gloss} named by ${anchor}`
    resolved.push({ gloss, glossed, basis, records: records.size })
    const held = glossesOfWord.get(glossed)
    if (held === undefined) glossesOfWord.set(glossed, [gloss])
    else held.push(gloss)
  }

  // GLOSS_OF, from the gloss to the glossed word
  for (const r of resolved) {
    rows.push({
      origin: "resolved",
      dataset: "british-library",
      src_label: "Name",
      src_name: r.gloss,
      relation: "GLOSS_OF",
      tgt_label: "Name",
      tgt_name: r.glossed,
      props: { heuristic: HEURISTIC, basis: r.basis }
    })
  }

  // the second step: two strings each the gloss of one and the same
  // word; the one that fewer records name takes VARIANT_OF the other
  for (const [glossed, glosses] of glossesOfWord) {
    const uniq = Array.from(new Set(glosses)).sort(cmpStr)
    if (uniq.length < 2) continue
    for (let i = 0; i < uniq.length; i++) {
      for (let j = i + 1; j < uniq.length; j++) {
        const a = uniq[i]!
        const b = uniq[j]!
        const da = graph.names.get(a)?.records.size ?? 0
        const db = graph.names.get(b)?.records.size ?? 0
        let from: string
        let to: string
        if (da !== db) {
          from = da < db ? a : b
          to = da < db ? b : a
        } else {
          from = cmpStr(a, b) > 0 ? a : b
          to = cmpStr(a, b) > 0 ? b : a
        }
        variants.push({ from, to, basis: `both gloss ${glossed}` })
      }
    }
  }
  variants.sort((a, b) =>
    a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1 : a.to > b.to ? 1 : 0
  )
  for (const v of variants) {
    rows.push({
      origin: "resolved",
      dataset: "british-library",
      src_label: "Name",
      src_name: v.from,
      relation: "VARIANT_OF",
      tgt_label: "Name",
      tgt_name: v.to,
      props: { heuristic: HEURISTIC, basis: v.basis }
    })
  }

  return {
    heuristic: HEURISTIC,
    rows,
    resolved,
    variants,
    refused,
    parameters: {
      anchor: "a read or a column of layer 1 names one of the two words elsewhere; the KB never anchors",
      pairs_considered: sortedKeys.length
    }
  }
}
