/**
 * The near name of a hub (checkpoint 04, 6.3).
 *
 * Reads. The reach (5.3). Then one of three: one record names both
 * (5.4), the frame (5.5), or how a reading takes the two strings
 * (5.2).
 *
 * Rule. A hub is a Name that five Records or more reach, and that
 * holds a word of four letters or more. A Name s is near a hub h when
 * five things hold: fewer Records reach s than h; both hold a word of
 * four letters or more; the strings are not equal under the fold; on
 * the tokens of the key of the fold either the two have the same
 * number of tokens and each pair in the same position is equal, or
 * one letter apart where both have five letters or more, or one is an
 * initial of the other, with two letters at most and a prefix of it;
 * or s has fewer tokens, and its tokens align in order with the last
 * tokens of h, so that leading words of h are left out; at least one
 * token of s with three letters or more does matching work. No token
 * of s is left without a match, so no word is added (item 45).
 *
 * The hub holds s when one of three holds:
 *  - one Record reaches both (5.4);
 *  - the frame (5.5): a mention of s and a mention of h sit in the
 *    same field of the same dataset, carry the same term if both
 *    carry one, and one date of the one frame equals a date of the
 *    other — a date is a context; a verb, a role or a slot is not
 *    (item 46, and the refusal of the verb as context in section 8);
 *  - every mention of s and every mention of h carry one and the
 *    same Term (5.2).
 *
 * Writes. VARIANT_OF, Name to Name, from the string that fewer
 * records name to the hub.
 *
 * Refusals (checkpoint 04, section 8): a word added to a name is
 * refused by the strict rule; the verb as context is refused; a
 * string with no word of four letters is never a near name (item 50).
 *
 * Parameters, declared (checkpoint 04, 7.2): the hub stands at five
 * records; a word matches one letter apart where both have five
 * letters or more; an initial carries two letters at most; a token
 * needs three letters to do matching work.
 */
import type { PropValue, Row } from "../rows.ts"
import { foldPlain, foldTokens, type GraphView, type NameInfo } from "./graph.ts"

export interface NearNameResult {
  readonly heuristic: string
  readonly rows: Array<Row>
  readonly resolved: Array<{ readonly from: string; readonly to: string; readonly leg: string; readonly basis: string }>
  readonly refused: Array<{ readonly value: string; readonly hub: string; readonly reason: string }>
  readonly parameters: { readonly [k: string]: PropValue }
}

export const HEURISTIC = "near_name"

/** the declared parameters (checkpoint 04, 7.2) */
const HUB_RECORDS = 5
const ONE_LETTER_MIN = 5
const INITIAL_MAX = 2
const SOLID_MIN = 3
const WORD_MIN = 4

/** The strict rule's shared parameters: the heuristic declares them
 *  (checkpoint 04, 7.2) and the measurement of the other datasets
 *  reports the same numbers. */
export const NEAR_PARAMETERS = {
  hub_records: HUB_RECORDS,
  one_letter_min: ONE_LETTER_MIN,
  initial_max: INITIAL_MAX,
  solid_min: SOLID_MIN,
  word_min: WORD_MIN
} as const

export const hasWord = (s: string): boolean => /\p{L}{4,}/u.test(s)

/** The noun groups of the read terms: the three slots of a place are
 *  one noun, as checkpoint 04's own measurement groups them (F11);
 *  any other term stands alone. */
const NOUN_OF_TERM: Readonly<Record<string, string>> = {
  place: "place",
  places: "place",
  copied_place: "place"
}

const nounOfTerm = (t: string): string => NOUN_OF_TERM[t] ?? t

/** Levenshtein distance, as the measurement script computed it. */
const dist = (a: string, b: string): number => {
  const n = a.length
  const m = b.length
  if (!n) return m
  if (!m) return n
  let prev: Array<number> = Array.from({ length: m + 1 }, (_, j) => j)
  for (let i = 1; i <= n; i++) {
    const cur: Array<number> = [i]
    for (let j = 1; j <= m; j++) {
      cur[j] = Math.min(
        prev[j]! + 1,
        cur[j - 1]! + 1,
        prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)
      )
    }
    prev = cur
  }
  return prev[m]!
}

/** The strict near rule: no word added, only leading words of the hub
 *  left out. Returns how the tokens differ, or undefined. The
 *  measurement of the other datasets (src/domain/measure.ts) runs the
 *  same rule, so the two cannot drift. */
export const nearStrict = (s: string, h: string): string | undefined => {
  const ts = foldTokens(s)
  const th = foldTokens(h)
  if (!ts.length || !th.length || ts.length > th.length) return undefined
  if (foldPlain(s) === foldPlain(h)) return undefined
  const off = th.length - ts.length
  const how = new Set<string>()
  let solid = 0
  let changed = 0
  for (let i = 0; i < ts.length; i++) {
    const t = ts[i]!
    const u = th[i + off]!
    if (t === u) {
      if (t.length >= SOLID_MIN) solid += 1
      continue
    }
    if (t.length <= INITIAL_MAX && u.startsWith(t)) {
      how.add("an initial")
      if (u.length >= SOLID_MIN) solid += 1
      changed += 1
      continue
    }
    if (u.length <= INITIAL_MAX && t.startsWith(u)) {
      how.add("an initial")
      solid += 1
      changed += 1
      continue
    }
    if (
      u.length >= ONE_LETTER_MIN &&
      Math.abs(t.length - u.length) <= 1 &&
      dist(t, u) === 1
    ) {
      how.add("one letter")
      solid += 1
      changed += 1
      continue
    }
    return undefined
  }
  if (!solid) return undefined
  if (!changed && !off) return undefined // punctuation only: the fold's
  const said: Array<string> = []
  if (off) said.push(off === 1 ? "1 leading word of the hub left out" : `${off} leading words of the hub left out`)
  if (changed) said.push(Array.from(how).join(" and "))
  return said.join(", ")
}

/** 5.4 — one record names both. */
const sameRecordLeg = (
  s: NameInfo,
  h: NameInfo
): string | undefined => {
  for (const r of s.records) {
    if (h.records.has(r)) return r
  }
  return undefined
}

/** The dates the frame carries: for a Record and a field, the values
 *  the frame's date_as_written interpretations print (5.5). */
const frameIndex = (graph: GraphView): Map<string, ReadonlyArray<string>> => {
  const out = new Map<string, ReadonlyArray<string>>()
  for (const info of graph.names.values()) {
    for (const m of info.mentions) {
      if (m.record === "") continue
      const dates = m.values.get("date_as_written")
      if (dates === undefined || dates.length === 0) continue
      const key = `${m.record}|${m.field}`
      const held = out.get(key)
      if (held === undefined) {
        out.set(key, [...dates])
        continue
      }
      const merged = [...held]
      for (const d of dates) if (!merged.includes(d)) merged.push(d)
      out.set(key, merged)
    }
  }
  return out
}

export const nearName = (graph: GraphView): NearNameResult => {
  const rows: Array<Row> = []
  const resolved: Array<{ from: string; to: string; leg: string; basis: string }> = []
  const refused: Array<{ value: string; hub: string; reason: string }> = []

  const parameters: { [k: string]: PropValue } = { ...NEAR_PARAMETERS }

  // the dates the frames carry (5.5)
  const frames = frameIndex(graph)

  // the strings the prose carries: the near name reads mentions
  const info = Array.from(graph.names.entries())
    .filter(([, v]) => v.mentions.length > 0)
    .map(([name, v]) => ({ name, ...v }))
  const degrees = new Map(info.map((x) => [x.name, x.records.size]))

  const hubs = info
    .filter((x) => x.records.size >= HUB_RECORDS && hasWord(x.name))
    .sort((a, b) => b.records.size - a.records.size || (a.name < b.name ? -1 : 1))

  /** the terms a mention carries */
  const mentionTerms = (m: { terms: Map<string, number> }): ReadonlyArray<string> =>
    Array.from(m.terms.keys())

  /** 5.2 — how a reading takes a string: the noun every one of its
   *  mentions carries. The three slots of a place are one noun, as
   *  the checkpoint's own measurement groups them (F11: place,
   *  places, copied_place); any other term stands alone. */
  const alikeTerm = (x: { mentions: Array<{ terms: Map<string, number> }> }): string | undefined => {
    let common: Set<string> | undefined
    for (const m of x.mentions) {
      const nouns = new Set(Array.from(m.terms.keys()).map(nounOfTerm))
      common = common === undefined
        ? nouns
        : new Set(Array.from(common).filter((t) => nouns.has(t)))
      if (common.size === 0) return undefined
    }
    if (common === undefined || common.size === 0) return undefined
    return Array.from(common).sort()[0]
  }

  for (const h of hubs) {
    for (const s of info) {
      if (s.name === h.name) continue
      if ((degrees.get(s.name) ?? 0) >= (degrees.get(h.name) ?? 0)) continue
      if (!hasWord(s.name)) continue // item 50
      const how = nearStrict(s.name, h.name)
      if (how === undefined) continue

      // leg 1 — one record names both (5.4)
      const shared = sameRecordLeg(s, h)
      if (shared !== undefined) {
        resolved.push({ from: s.name, to: h.name, leg: "one record names both", basis: shared })
        continue
      }

      // leg 2 — the frame (5.5): the same field of the same dataset —
      // the two mentions need not sit on one record — the same term
      // if both carry one, and a date of the one frame equal to a
      // date of the other. A date is a context; a verb, a role or a
      // slot is not (item 46).
      let frame: { role: string; date: string } | undefined
      outer:
      for (const ms of s.mentions) {
        if (ms.record === "") continue
        for (const mh of h.mentions) {
          if (mh.record === "") continue
          if (ms.field !== mh.field) continue
          if (graph.datasetOf(ms.record) !== graph.datasetOf(mh.record)) continue
          const ts = mentionTerms(ms)
          const th = mentionTerms(mh)
          let role = ""
          if (ts.length > 0 && th.length > 0) {
            const sharedTerm = ts.find((t) => th.includes(t))
            if (sharedTerm === undefined) continue
            role = sharedTerm
          }
          const sDates = frames.get(`${ms.record}|${ms.field}`) ?? []
          const hDates = frames.get(`${mh.record}|${mh.field}`) ?? []
          for (const d of sDates) {
            if (hDates.includes(d)) {
              frame = { role, date: d }
              break outer
            }
          }
        }
      }
      if (frame !== undefined) {
        resolved.push({
          from: s.name,
          to: h.name,
          leg: "the frame",
          basis: frame.role === "" ? frame.date : `${frame.role} | ${frame.date}`
        })
        continue
      }

      // leg 3 — how a reading takes the two strings (5.2): the noun
      // every mention of s carries, and the same noun on h
      const ts = alikeTerm(s)
      const th = alikeTerm(h)
      if (ts !== undefined && ts === th) {
        resolved.push({
          from: s.name,
          to: h.name,
          leg: "read alike",
          basis: `${ts}`
        })
        continue
      }

      refused.push({ value: s.name, hub: h.name, reason: how })
    }
  }

  // the leads, deterministically
  resolved.sort((a, b) =>
    a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1 : a.to > b.to ? 1 : 0
  )
  for (const r of resolved) {
    rows.push({
      origin: "resolved",
      dataset: graph.datasetOf(r.from),
      src_label: "Name",
      src_name: r.from,
      relation: "VARIANT_OF",
      tgt_label: "Name",
      tgt_name: r.to,
      props: { heuristic: HEURISTIC, basis: `${r.leg}: ${r.basis}` }
    })
  }

  return { heuristic: HEURISTIC, rows, resolved, refused, parameters }
}
