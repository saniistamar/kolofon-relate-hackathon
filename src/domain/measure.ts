/**
 * The near name measured where the heuristic had no measurement: on the
 * columns of DREAMSEA and on the labels of Wikidata (checkpoint 04,
 * 6.3 — "The rule was measured where mentions exist today, which is the
 * prose of the Library" — and 15.2, "measure each heuristic on every
 * dataset"). kolofon/004 phase 5 S2.
 *
 * The rule and the parameters are the heuristic's own: the strict token
 * rule of near-name.ts runs unchanged, and a hub is a string that five
 * records or more reach and that holds a word of four letters or more.
 * The strings are the ones the columns name — a DREAMSEA row's copyist,
 * its places, its item titles and the rest, divided the way the dataset
 * divides a list; a Wikidata item's English label and aliases. The
 * reach is the records that name the string through any of those
 * columns.
 *
 * The legs read the columns themselves:
 *  - R — one record names both (5.4);
 *  - C — the frame (5.5): the same column of the same dataset, and a
 *    date the one row prints equal to a date the other row prints —
 *    the copying date for DREAMSEA, the inception or the publication
 *    date for Wikidata.
 * The third leg of the heuristic, K — both read alike (5.2) — needs
 * readings, and no read runs on these columns: the measurement reports
 * it as not measurable there, and a pair it would have held stands
 * refused with the reason it has.
 *
 * This is a measurement, not a heuristic: it writes no row and merges
 * nothing. Its numbers land in data/resolution/report.json.
 */
import { cmpStr } from "./json.ts"
import type { Table } from "./native.ts"
import { dreamseaSet, barSet } from "./native.ts"
import { hasWord, nearStrict, NEAR_PARAMETERS } from "./resolution/near-name.ts"

export interface NearNameMeasurement {
  readonly strings: number
  readonly hubs: number
  readonly strict: number
  readonly held_by_one_record: number
  readonly held_by_frame: number
  readonly refused: number
  readonly resolved: Array<{
    readonly from: string
    readonly to: string
    readonly leg: string
    readonly basis: string
    readonly records: readonly [number, number]
  }>
  readonly refused_pairs: Array<{
    readonly value: string
    readonly hub: string
    readonly reason: string
    readonly records: readonly [number, number]
  }>
  readonly not_measurable: ReadonlyArray<string>
}

export interface Measurement {
  readonly near_name: {
    readonly reads: ReadonlyArray<string>
    readonly parameters: typeof NEAR_PARAMETERS
    readonly dreamsea: NearNameMeasurement
    readonly wikidata: NearNameMeasurement
  }
}

interface Named {
  readonly name: string
  readonly records: Set<string>
  readonly fields: Set<string>
}

const measurer = (
  named: ReadonlyArray<Named>,
  framesOf: (n: Named) => ReadonlyArray<readonly [string, string]>,
  notMeasurable: ReadonlyArray<string>
): NearNameMeasurement => {
  const info = named.filter((x) => x.records.size > 0)
  const hubs = info
    .filter((x) => x.records.size >= NEAR_PARAMETERS.hub_records && hasWord(x.name))
    .sort((a, b) => b.records.size - a.records.size || (a.name < b.name ? -1 : 1))
  const resolved: NearNameMeasurement["resolved"] = []
  const refused: NearNameMeasurement["refused_pairs"] = []
  for (const h of hubs) {
    for (const s of info) {
      if (s.name === h.name) continue
      if (s.records.size >= h.records.size) continue
      if (!hasWord(s.name)) continue
      const how = nearStrict(s.name, h.name)
      if (how === undefined) continue
      const shared = [...s.records].find((r) => h.records.has(r))
      if (shared !== undefined) {
        resolved.push({
          from: s.name, to: h.name, leg: "one record names both", basis: shared,
          records: [s.records.size, h.records.size]
        })
        continue
      }
      let frame: { field: string; date: string } | undefined
      const sFrames = framesOf(s)
      if (sFrames.length > 0) {
        const hDates = new Map<string, string>()
        for (const [field, date] of framesOf(h)) {
          hDates.set(date, field)
        }
        for (const [field, date] of sFrames) {
          const hf = hDates.get(date)
          if (hf !== undefined) {
            frame = { field, date }
            break
          }
        }
      }
      if (frame !== undefined) {
        resolved.push({
          from: s.name, to: h.name, leg: "the frame",
          basis: `${frame.field} | ${frame.date}`,
          records: [s.records.size, h.records.size]
        })
        continue
      }
      refused.push({
        value: s.name, hub: h.name, reason: how,
        records: [s.records.size, h.records.size]
      })
    }
  }
  const byName = new Map(info.map((x) => [x.name, x]))
  const degree = (x: string): number => byName.get(x)?.records.size ?? 0
  resolved.sort((a, b) =>
    a.from < b.from ? -1 : a.from > b.from ? 1 : a.to < b.to ? -1 : a.to > b.to ? 1 : 0
  )
  refused.sort((a, b) =>
    a.value < b.value ? -1 : a.value > b.value ? 1 : a.hub < b.hub ? -1 : a.hub > b.hub ? 1 : 0
  )
  return {
    strings: info.length,
    hubs: hubs.length,
    strict: resolved.length + refused.length,
    held_by_one_record: resolved.filter((r) => r.leg === "one record names both").length,
    held_by_frame: resolved.filter((r) => r.leg === "the frame").length,
    refused: refused.length,
    resolved: resolved.map((r) => ({
      from: r.from, to: r.to, leg: r.leg, basis: r.basis,
      records: [degree(r.from), degree(r.to)] as readonly [number, number]
    })),
    refused_pairs: refused.map((r) => ({
      value: r.value, hub: r.hub, reason: r.reason,
      records: [degree(r.value), degree(r.hub)] as readonly [number, number]
    })),
    not_measurable: notMeasurable
  }
}

/** The DREAMSEA columns that name strings, as the register's emitters
 *  project them; the comma divides in item_N_language and nowhere else
 *  (item 36). */
const DREAMSEA_COLUMNS: ReadonlyArray<readonly [string, boolean]> = [
  ["copyist", false],
  ["sponsor", false],
  ["place_of_copying", false],
  ["name_of_collection", false],
  ["city_province", false],
  ["country", false],
  ["script", false],
  ["subject_matter", false],
  ["item_1_language", true],
  ["item_2_language", true],
  ["item_3_language", true],
  ["item_4_language", true],
  ["item_5_language", true],
  ["item_6_language", true],
  ["item_7_language", true],
  ["item_8_language", true],
  ["item_9_language", true],
  ["item_10_language", true],
  ["item_1_title_in_english_script", false],
  ["item_1_title_in_native_script", false],
  ["item_1_title_in_roman_script", false],
  ["item_2_title_in_english_script", false],
  ["item_2_title_in_native_script", false],
  ["item_2_title_in_roman_script", false],
  ["item_3_title_in_english_script", false],
  ["item_3_title_in_native_script", false],
  ["item_3_title_in_roman_script", false],
  ["item_4_title_in_english_script", false],
  ["item_4_title_in_native_script", false],
  ["item_4_title_in_roman_script", false],
  ["item_5_title_in_english_script", false],
  ["item_5_title_in_native_script", false],
  ["item_5_title_in_roman_script", false],
  ["item_6_title_in_english_script", false],
  ["item_6_title_in_native_script", false],
  ["item_6_title_in_roman_script", false],
  ["item_7_title_in_english_script", false],
  ["item_7_title_in_native_script", false],
  ["item_7_title_in_roman_script", false],
  ["item_8_title_in_english_script", false],
  ["item_8_title_in_native_script", false],
  ["item_8_title_in_roman_script", false],
  ["item_9_title_in_english_script", false],
  ["item_9_title_in_native_script", false],
  ["item_9_title_in_roman_script", false],
  ["item_10_title_in_english_script", false],
  ["item_10_title_in_native_script", false],
  ["item_10_title_in_roman_script", false]
]

const statedValue = (v: string): boolean =>
  !["", "anonymous", "none", "n/a", "-"].includes(v.trim().toLowerCase())

export const measureNearName = (ds: Table, wd: Table): Measurement => {
  // --- DREAMSEA: the columns of dreamsea_detail --------------------------
  const dsStrings = new Map<string, Named>()
  const dsDates = new Map<string, Array<string>>() // msid -> the dates the row prints
  for (const r of ds) {
    const msid = (r["msid"] ?? "").trim()
    if (!statedValue(msid)) continue
    const dates: Array<string> = []
    for (const c of ["copying_date_in_gregorian", "copying_date_in_native_date"]) {
      const v = (r[c] ?? "").trim()
      if (statedValue(v)) dates.push(v)
    }
    dsDates.set(msid, dates)
    for (const [column, commaToo] of DREAMSEA_COLUMNS) {
      for (const part of dreamseaSet(r[column] ?? "", commaToo)) {
        if (!statedValue(part)) continue
        let entry = dsStrings.get(part)
        if (entry === undefined) {
          entry = { name: part, records: new Set(), fields: new Set() }
          dsStrings.set(part, entry)
        }
        entry.records.add(msid)
        entry.fields.add(column)
      }
    }
  }
  const dreamsea = measurer(
    [...dsStrings.values()],
    (n) => {
      const out: Array<readonly [string, string]> = []
      for (const field of [...n.fields].sort(cmpStr)) {
        for (const msid of n.records) {
          for (const date of dsDates.get(msid) ?? []) out.push([field, date])
        }
      }
      return out
    },
    ["read alike (5.2) — no read runs on the columns"]
  )

  // --- Wikidata: the labels of the items ---------------------------------
  const wdStrings = new Map<string, Named>()
  const wdDates = new Map<string, Array<string>>() // qid -> the dates the item prints
  for (const r of wd) {
    const qid = (r["qid"] ?? "").trim()
    if (!statedValue(qid)) continue
    const dates: Array<string> = []
    for (const c of ["wd_P571", "wd_P577"]) {
      for (const part of barSet(r[c] ?? "")) dates.push(part)
    }
    wdDates.set(qid, dates)
    for (const column of ["label_en", "aliases_en"]) {
      for (const part of barSet(r[column] ?? "")) {
        let entry = wdStrings.get(part)
        if (entry === undefined) {
          entry = { name: part, records: new Set(), fields: new Set() }
          wdStrings.set(part, entry)
        }
        entry.records.add(qid)
        entry.fields.add(column)
      }
    }
  }
  const wikidata = measurer(
    [...wdStrings.values()],
    (n) => {
      const out: Array<readonly [string, string]> = []
      for (const field of [...n.fields].sort(cmpStr)) {
        for (const qid of n.records) {
          for (const date of wdDates.get(qid) ?? []) out.push([field, date])
        }
      }
      return out
    },
    [
      "one record names both — an item labels a string once",
      "read alike (5.2) — no read runs on the labels"
    ]
  )

  return {
    near_name: {
      reads: [
        "the reach on the columns of the dataset (5.3)",
        "one record names both (5.4)",
        "the frame, on the dates the columns carry (5.5)"
      ],
      parameters: NEAR_PARAMETERS,
      dreamsea,
      wikidata
    }
  }
}
