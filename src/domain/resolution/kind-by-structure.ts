/**
 * The kind by structure (checkpoint 04, 6.5).
 *
 * Reads. What reaches a string (5.1), and how a reading takes it
 * (5.2).
 *
 * Rule. No rule on strings. A Name takes USED_AS a Term when a
 * relation of layer 1 reaches it and the register gives that relation
 * the meaning of the Term, or when a mention of it carries that
 * Term. The Terms are the nouns of the register: language, script,
 * copyist, sponsor, author, holder, place, origin, subject,
 * collection, title. Each lead carries its basis, so that the two
 * kinds of source stay apart on the string.
 *
 * Writes. USED_AS, Name to Term.
 *
 * Two disagreements then become readable, and the heuristic decides
 * neither: a string used as two things that exclude each other, as a
 * language and a place; or two datasets using one string alike, which
 * is a meeting.
 */
import type { Row } from "../rows.ts"
import type { GraphView } from "./graph.ts"

export interface KindResult {
  readonly heuristic: string
  readonly rows: Array<Row>
  /** the register: the relation types and the noun each means */
  readonly register: Record<string, string>
  readonly resolved: Array<{ readonly name: string; readonly term: string; readonly basis: string }>
  readonly refused: Array<{ readonly value: string; readonly reason: string }>
  readonly parameters: { readonly [k: string]: string | number | ReadonlyArray<string> }
}

export const HEURISTIC = "kind_by_structure"

/** The register: the nouns of the layer-1 relations, as checkpoint 01
 *  4.7 and checkpoint 03, 3.2 mean them. */
export const NOUN_OF: Readonly<Record<string, string>> = {
  WRITTEN_IN: "language",
  IN_SCRIPT: "script",
  COPIED_BY: "copyist",
  SPONSORED_BY: "sponsor",
  AUTHORED_BY: "author",
  HELD_BY: "holder",
  LOCATED_IN: "place",
  COPIED_AT: "place",
  ORIGINATED_IN: "origin",
  HAS_SUBJECT: "subject",
  IN_COLLECTION: "collection",
  TITLED: "title",
  CONTAINS: "title"
}

export const kindByStructure = (graph: GraphView): KindResult => {
  const rows: Array<Row> = []
  const resolved: Array<{ name: string; term: string; basis: string }> = []
  const refused: Array<{ value: string; reason: string }> = []

  const names = Array.from(graph.names.keys()).sort()
  for (const name of names) {
    const info = graph.names.get(name)!
    // the columns: a relation of layer 1 reaches the string, and the
    // register gives that relation the meaning of the Term
    for (const rel of info.rels.keys()) {
      const noun = NOUN_OF[rel]
      if (noun === undefined) continue
      resolved.push({ name, term: noun, basis: `column: ${rel}` })
    }
    // the readings: a mention of the string carries the Term
    for (const [term, count] of info.terms) {
      resolved.push({ name, term, basis: `reading: ${term} on ${count} mention(s)` })
    }
  }

  // one lead per (name, term, basis)
  const seen = new Set<string>()
  const unique = resolved
    .sort((a, b) =>
      a.name < b.name ? -1 : a.name > b.name ? 1 : a.term < b.term ? -1 : a.term > b.term ? 1 : cmpBasis(a.basis, b.basis)
    )
    .filter((r) => {
      const key = `${r.name}\u0000${r.term}\u0000${r.basis}`
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })

  for (const r of unique) {
    rows.push({
      origin: "resolved",
      dataset: graph.datasetOf(r.name),
      src_label: "Name",
      src_name: r.name,
      relation: "USED_AS",
      tgt_label: "Term",
      tgt_name: r.term,
      props: { heuristic: HEURISTIC, basis: r.basis }
    })
  }

  return {
    heuristic: HEURISTIC,
    rows,
    register: NOUN_OF,
    resolved: unique,
    refused,
    parameters: {
      register_nouns: Object.keys(NOUN_OF).sort(),
      note: "no rule on strings; the disagreements stay readable and undecided"
    }
  }
}

const cmpBasis = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0)
