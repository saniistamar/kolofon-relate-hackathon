/**
 * The graph the resolution layer reads: layers 0 to 2 as the Vault
 * holds them, seen as the eight structural properties name them
 * (checkpoint 04, section 5). A structural property is a fact about a
 * string that the graph states by its shape — which relations reach
 * it, from which datasets, on how many records. It is never the
 * letters of the string; the letters only fold.
 */
import type { Vault } from "../vault.ts"

export interface MentionInfo {
  /** the Record that mentions it */
  readonly record: string
  readonly field: string
  readonly start: number
  readonly end: number
  /** the Name the mention reaches (HAS_STRING) */
  readonly string: string
  /** the Terms the mention's interpretations carry, with their counts */
  readonly terms: Map<string, number>
  /** the values the interpretations carry in `value` (a date or a
   *  shelfmark in the form the source printed) */
  readonly values: Map<string, ReadonlyArray<string>>
}

export interface NameInfo {
  /** 5.3 — the reach: how many distinct Records reach the string,
   *  through a relation of layer 1 or through a mention */
  readonly records: Set<string>
  /** 5.1 — what reaches a string: the relations of layer 1 that reach
   *  it, with the dataset each comes from */
  readonly rels: Map<string, Set<string>>
  /** 5.2 — how a reading takes it: the terms its mentions carry */
  readonly mentions: Array<MentionInfo>
  readonly terms: Map<string, number>
}

export interface GraphView {
  readonly names: Map<string, NameInfo>
  /** 5.7 — a row of the KB: a Name an identifier reaches through
   *  CALLED, and how many identifiers reach it */
  readonly called: Map<string, Set<string>>
  /** 5.6 — the identifier of a record, per dataset */
  readonly identifiers: Map<string, ReadonlySet<string>>
  /** the values the reads returned, as printed (the gloss's anchor
   *  reads this; the KB never anchors) */
  readonly readValues: ReadonlySet<string>
  /** the dataset prefix of a Record key, as the build writes it */
  datasetOf(record: string): string
}

export const datasetOfRecord = (record: string): string =>
  record.includes(":") ? record.slice(0, record.indexOf(":")) : record

/** A Mention node's name is its address: record|field|start|end. */
const parseMentionName = (
  name: string
): { record: string; field: string; start: number; end: number } | undefined => {
  const parts = name.split("|")
  if (parts.length !== 4) return undefined
  const start = Number(parts[2])
  const end = Number(parts[3])
  if (!Number.isInteger(start) || !Number.isInteger(end)) return undefined
  return { record: parts[0]!, field: parts[1]!, start, end }
}

export const buildGraph = (vault: Vault, readValues: ReadonlySet<string>): GraphView => {
  const names = new Map<string, NameInfo>()
  const nameOf = (n: string): NameInfo => {
    let info = names.get(n)
    if (info === undefined) {
      info = {
        records: new Set(),
        rels: new Map(),
        mentions: [],
        terms: new Map()
      }
      names.set(n, info)
    }
    return info
  }

  // mentions by their address, until the edges join them up
  const mentionStrings = new Map<string, string>()
  const mentionTerms = new Map<string, Map<string, number>>()
  const mentionRecords = new Map<string, string>()
  const mentionValues = new Map<string, Map<string, Array<string>>>()

  const called = new Map<string, Set<string>>()
  const identifiers = new Map<string, Set<string>>()

  // every Name node the layers wrote, reached or not
  const nameNodes = vault.nodes.get("Name")
  if (nameNodes !== undefined) {
    for (const n of nameNodes.keys()) nameOf(n)
  }

  for (const [key, entries] of vault.edges) {
    const [sl, , rel, tl] = key.split("\u0000")
    if (sl === undefined || rel === undefined || tl === undefined) continue
    for (const e of entries) {
      if (rel === "HAS_STRING" && sl === "Mention" && tl === "Name") {
        mentionStrings.set(e.sn, e.tn)
        nameOf(e.tn)
        continue
      }
      if (rel === "MENTIONS" && sl === "Record" && tl === "Mention") {
        mentionRecords.set(e.tn, e.sn)
        continue
      }
      if (rel === "INTERPRETED_AS" && sl === "Mention" && tl === "Term") {
        let terms = mentionTerms.get(e.sn)
        if (terms === undefined) {
          terms = new Map()
          mentionTerms.set(e.sn, terms)
        }
        terms.set(e.tn, (terms.get(e.tn) ?? 0) + 1)
        const v = e.props["value"]
        if (typeof v === "string" && v !== "") {
          let values = mentionValues.get(e.sn)
          if (values === undefined) {
            values = new Map()
            mentionValues.set(e.sn, values)
          }
          const held = values.get(e.tn)
          if (held === undefined) values.set(e.tn, [v])
          else if (!held.includes(v)) held.push(v)
        }
        continue
      }
      if (rel === "CALLED" && sl === "Name" && tl === "Name") {
        let ids = called.get(e.tn)
        if (ids === undefined) {
          ids = new Set()
          called.set(e.tn, ids)
        }
        ids.add(e.sn)
        continue
      }
      if (rel === "IDENTIFIED_BY" && sl === "Record" && tl === "Name") {
        const ds = datasetOfRecord(e.sn)
        let set = identifiers.get(ds)
        if (set === undefined) {
          set = new Set()
          identifiers.set(ds, set)
        }
        set.add(e.tn)
        continue
      }
      // a relation of layer 1 from a Record to a Name
      if (sl === "Record" && tl === "Name") {
        const info = nameOf(e.tn)
        info.records.add(e.sn)
        let datasets = info.rels.get(rel)
        if (datasets === undefined) {
          datasets = new Set()
          info.rels.set(rel, datasets)
        }
        datasets.add(datasetOfRecord(e.sn))
      }
    }
  }

  // the mentions join their Name, their Record and their Terms
  for (const [mentionName, str] of mentionStrings) {
    const info = nameOf(str)
    const addr = parseMentionName(mentionName)
    if (addr === undefined) continue
    const record = mentionRecords.get(mentionName)
    const terms = mentionTerms.get(mentionName) ?? new Map<string, number>()
    if (record !== undefined) info.records.add(record)
    for (const [t, c] of terms) info.terms.set(t, (info.terms.get(t) ?? 0) + c)
    info.mentions.push({
      record: record ?? "",
      field: addr.field,
      start: addr.start,
      end: addr.end,
      string: str,
      terms,
      values: mentionValues.get(mentionName) ?? new Map()
    })
  }

  return {
    names,
    called,
    identifiers,
    readValues,
    datasetOf: datasetOfRecord
  }
}

/** The fold key: case folded; a combining mark dropped where its base
 *  letter is Latin and kept where the base is of another script; the
 *  ASCII full stop dropped; runs of whitespace become one space
 *  (checkpoint 04, 6.1; item 47). A fold that strips every mark joins
 *  different words in Thai, Lao and Arabic, and is refused. */
const isMark = /\p{M}/u
const isLatin = /\p{Script=Latin}/u

export const foldMarks = (s: string): string => {
  let base = ""
  let t = ""
  for (const ch of [...s.normalize("NFD")]) {
    if (isMark.test(ch)) {
      if (!isLatin.test(base)) t += ch
      continue
    }
    base = ch
    t += ch
  }
  return t.toLowerCase()
}

/** The fold without the dots and the whitespace: the equality the
 *  near name refuses and the anchor reads. */
export const foldPlain = (s: string): string => foldMarks(s)

/** The fold key of a lead: foldPlain, the full stop dropped, runs of
 *  whitespace one space, trimmed. */
export const foldKey = (s: string): string =>
  foldPlain(s).replace(/\./g, "").replace(/\s+/g, " ").trim()

/** The tokens of the fold: runs of letters and digits. */
export const foldTokens = (s: string): Array<string> =>
  foldPlain(s).split(/[^a-z0-9]+/).filter(Boolean)
