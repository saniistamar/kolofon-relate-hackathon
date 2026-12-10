/**
 * The readings: cache lines in, relation rows out, spans only.
 *
 * The law (kolofon/001 D4): a row counts only when its value occurs
 * verbatim in the state it was read from. The cache is an append log;
 * the reader supersedes: the last good line for a key wins, and an
 * earlier line is never read. A key with no good line yields failures
 * from its last attempt.
 *
 * The model's span wins when it slices the state exactly
 * (`spanSource: "model"`); otherwise a unique occurrence is located
 * (`"located"`); otherwise the row carries its value, the sentinel
 * position -1, and `spanSource: "none"`. A value that says nothing
 * (`Anonymous`, empty) earns no row at all.
 */
import { canonicalJson, isJsonObject, truthy, type Json } from "./json.ts"
import { asProp, failure, type Failure, type PropValue, type Row } from "./rows.ts"
import { type ClassDef, type SchemaDef, stated } from "./schema.ts"

export interface CacheLine {
  readonly key: {
    readonly class: string
    readonly record: string
    readonly index: number
    readonly state_hash: string
  }
  readonly request: { readonly state: string }
  readonly status: number
  readonly response: Json
}

const SENTENCE_SPLIT = /(?<=[.!?)\]])\s+(?=[A-Z('"])/

export interface SentenceSpan {
  readonly start: number
  readonly end: number
  readonly text: string
}

export const sentencesWithSpans = (state: string): Array<SentenceSpan> => {
  const out: Array<SentenceSpan> = []
  let pos = 0
  for (const part of state.split(SENTENCE_SPLIT)) {
    const start = state.indexOf(part, pos)
    if (start < 0) continue
    out.push({ start, end: start + part.length, text: part })
    pos = start + part.length
  }
  return out
}

/** (start, end, spanSource): model | located | none. */
export const locate = (
  state: string,
  value: string,
  span: Json | undefined
): [number, number, "model" | "located" | "none"] => {
  if (
    Array.isArray(span) &&
    span.length === 2 &&
    typeof span[0] === "number" &&
    typeof span[1] === "number" &&
    Number.isInteger(span[0]) &&
    Number.isInteger(span[1]) &&
    0 <= span[0] && span[0] < span[1] && span[1] <= state.length &&
    state.slice(span[0], span[1]) === value
  ) {
    return [span[0], span[1], "model"]
  }
  const n = state.split(value).length - 1
  if (n === 1) {
    const a = state.indexOf(value)
    return [a, a + value.length, "located"]
  }
  return [-1, -1, "none"]
}
/**
 * The true sentence a value sits in; the state when unknown.
 */
export const sentenceOf = (state: string, start: number): string => {
  if (start < 0) return state
  for (const { start: a, end: b, text } of sentencesWithSpans(state)) {
    if (a <= start && start < b) return text
  }
  return state
}

/**
 * The winning line per key: last good read wins; a key with no good
 * read keeps its last attempt, for the failure record.
 */
export const goodLines = (lines: Array<CacheLine>): Array<CacheLine> => {
  const last = new Map<string, CacheLine>()
  for (const l of lines) {
    const ident = `${l.key.class}\u0000${l.key.record}\u0000${l.key.index}\u0000${l.key.state_hash}`
    last.set(ident, l)
  }
  const winners = new Map<string, CacheLine>()
  for (const l of last.values()) {
    const ident2 = `${l.key.class}\u0000${l.key.record}\u0000${l.key.index}`
    const good = isGoodLine(l)
    if (good || !winners.has(ident2)) winners.set(ident2, l)
  }
  return Array.from(winners.values())
}

export const isGoodLine = (l: CacheLine): boolean =>
  l.status === 200 && isJsonObject(l.response) &&
  truthy(l.response["truncated"]) === false

const clip = (s: string, n: number): string => Array.from(s).slice(0, n).join("")

interface Single {
  readonly value: string
  readonly start: number
  readonly end: number
  readonly source: "model" | "located" | "none"
}

export interface ReadingsResult {
  readonly rows: Array<Row>
  readonly failures: Array<Failure>
}

export const readings = (
  lines: Array<CacheLine>,
  schema: SchemaDef,
  shelfmarks: ReadonlySet<string>
): ReadingsResult => {
  const rows: Array<Row> = []
  const failures: Array<Failure> = []

  for (const l of goodLines(lines)) {
    const cls: ClassDef | undefined = schema.classes.find(
      (c) => c.name === l.key.class
    )
    const base = {
      dataset: "british-library",
      class: l.key.class,
      record: l.key.record,
      index: l.key.index
    }
    if (l.status !== 200 || !isJsonObject(l.response)) {
      const detail = typeof l.response === "string"
        ? clip(l.response, 200)
        : clip(canonicalJson(l.response), 200)
      failures.push(failure(base, "http_error", detail))
      continue
    }
    const resp = l.response
    if (truthy(resp["truncated"])) {
      failures.push(failure(base, "truncated", ""))
      continue
    }
    const state = l.request.state
    const answers = resp["answers"] ?? {}
    const answerMap: { [key: string]: Json } = isJsonObject(answers)
      ? answers
      : {}

    // every value is checked verbatim before it earns anything
    const single = new Map<string, Single>()
    const lists = new Map<string, Array<Single>>()
    for (const f of cls?.fields.filter((x) => x.type === "text").map((x) => x.name) ?? []) {
      const a = answerMap[f]
      if (a === undefined) {
        failures.push(failure(base, "missing_answer", f))
        continue
      }
      if (!isJsonObject(a)) {
        failures.push(failure(base, "bad_type", f))
        continue
      }
      const v = a["value"]
      if (v === null || v === undefined) continue
      if (v === "") continue
      if (typeof v !== "string") {
        failures.push(failure(base, "bad_type", f))
        continue
      }
      if (!stated(v)) {
        failures.push(failure(base, "not_stated", `${f}: ${clip(v, 60)}`))
        continue
      }
      const [s, e, src] = locate(state, v, a["span"])
      if (src === "none" && !state.includes(v)) {
        failures.push(failure(base, "value_not_in_text", `${f}: ${clip(v, 120)}`))
        continue
      }
      if (truthy(a["span"]) && src !== "model") {
        failures.push(failure(base, "span_mismatch", `${f}: ${clip(v, 80)}`))
      }
      single.set(f, { value: v, start: s, end: e, source: src })
    }
    for (const f of cls?.fields.filter((x) => x.type === "list").map((x) => x.name) ?? []) {
      const a = answerMap[f]
      if (a === undefined) {
        failures.push(failure(base, "missing_answer", f))
        continue
      }
      if (!isJsonObject(a)) continue
      const v = a["value"]
      if (!Array.isArray(v)) continue
      const spans = truthy(a["spans"]) && Array.isArray(a["spans"]) ? a["spans"] : []
      const got: Array<Single> = []
      for (let i = 0; i < v.length; i++) {
        const item = v[i]
        if (typeof item !== "string" || item.trim().length === 0) continue
        if (!stated(item)) {
          failures.push(failure(base, "not_stated", `${f}: ${clip(item, 60)}`))
          continue
        }
        const sp = i < spans.length ? spans[i] : undefined
        const [s, e, src] = locate(state, item, sp)
        if (src === "none" && !state.includes(item)) {
          failures.push(failure(base, "value_not_in_text", `${f}: ${clip(item, 120)}`))
          continue
        }
        if (truthy(sp) && src !== "model") {
          failures.push(failure(base, "span_mismatch", `${f}: ${clip(item, 80)}`))
        }
        got.push({ value: item, start: s, end: e, source: src })
      }
      lists.set(f, got)
    }

    const evidence = (f: string, sentence: string): { [k: string]: PropValue } => ({
      field: f,
      sentence,
      origin: "inferred"
    })
    const confidence = (f: string): { [k: string]: PropValue } => ({
      confidence: asProp(isJsonObject(answerMap[f])
        ? (answerMap[f] as { [key: string]: Json })["confidence"]
        : undefined)
    })

    if (l.key.class === "custody" || l.key.class === "acquisition") {
      const shared: { [k: string]: PropValue } = {}
      // field names in, property keys out: the date rides as dateAsWritten
      for (const f of ["verb", "date_as_written", "place"]) {
        if (single.has(f)) shared[f === "date_as_written" ? "dateAsWritten" : f] =
          single.get(f)!.value
      }
      let parties = 0
      const roles: Array<readonly [string, string]> = [
        ["transfer_from", "from_party"],
        ["transfer_to", "to_party"]
      ]
      for (const [role, f] of roles) {
        const s = single.get(f)
        if (s === undefined) continue
        parties += 1
        rows.push(edge(
          "Manuscript", l.key.record, "MENTIONS", "Name", s.value,
          {
            kind: "party",
            role,
            spanStart: s.start,
            spanEnd: s.end,
            spanSource: s.source,
            ...shared,
            ...evidence(f, state),
            ...confidence(f)
          }
        ))
      }
      if (parties === 0 && ["verb", "date_as_written", "place"].some((f) => single.has(f))) {
        const detail = clip(
          Object.keys(shared).map((k) => `${k}=${shared[k]}`).join("; "),
          160
        )
        failures.push(failure(base, "partyless_transfer", detail))
      }
      continue
    }

    // content: one record, many relations
    const cites: Array<Row> = []
    const cited = lists.get("cited_shelfmarks") ?? []
    for (const { value: item, start: s, end: e, source: src } of cited) {
      const sent = sentenceOf(state, s)
      const conf = confidence("cited_shelfmarks")
      if (shelfmarks.has(item)) {
        cites.push(edge(
          "Manuscript", l.key.record, "CITES", "Manuscript", item,
          {
            spanStart: s,
            spanEnd: e,
            spanSource: src,
            sentence: sent,
            field: "cited_shelfmarks",
            origin: "inferred",
            ...conf
          }
        ))
      } else {
        rows.push(edge(
          "Manuscript", l.key.record, "MENTIONS", "Name", item,
          {
            kind: "shelfmark",
            spanStart: s,
            spanEnd: e,
            spanSource: src,
            sentence: sent,
            field: "cited_shelfmarks",
            origin: "inferred",
            ...conf
          }
        ))
      }
    }
    const defect = single.get("defect_note")
    if (defect !== undefined) {
      const v = defect.value
      for (const c of cites) {
        (c.props as { [key: string]: PropValue })["defect"] = v
      }
    }
    rows.push(...cites)

    const copiedBy = single.get("copied_by")
    if (copiedBy !== undefined) {
      const props: { [key: string]: PropValue } = {
        role: "copyist",
        spanStart: copiedBy.start,
        spanEnd: copiedBy.end,
        spanSource: copiedBy.source,
        ...evidence("copied_by", sentenceOf(state, copiedBy.start)),
        ...confidence("copied_by")
      }
      const copiedDate = single.get("copied_date_as_written")
      if (copiedDate !== undefined) props["dateAsWritten"] = copiedDate.value
      rows.push(edge(
        "Manuscript", l.key.record, "COPIED_BY", "Name", copiedBy.value, props
      ))
    }
    const copiedPlace = single.get("copied_place")
    if (copiedPlace !== undefined) {
      const props: { [key: string]: PropValue } = {
        kind: "place",
        role: "place_of_copying",
        spanStart: copiedPlace.start,
        spanEnd: copiedPlace.end,
        spanSource: copiedPlace.source,
        ...evidence("copied_place", sentenceOf(state, copiedPlace.start)),
        ...confidence("copied_place")
      }
      const copiedDate = single.get("copied_date_as_written")
      if (copiedDate !== undefined) props["dateAsWritten"] = copiedDate.value
      rows.push(edge(
        "Manuscript", l.key.record, "MENTIONS", "Name", copiedPlace.value, props
      ))
    }

    const sameScribe = single.get("same_scribe_with")
    if (sameScribe !== undefined) {
      const sent = sentenceOf(state, sameScribe.start)
      if (shelfmarks.has(sameScribe.value)) {
        rows.push(edge(
          "Manuscript", l.key.record, "SAME_HAND", "Manuscript", sameScribe.value,
          {
            spanStart: sameScribe.start,
            spanEnd: sameScribe.end,
            spanSource: sameScribe.source,
            ...evidence("same_scribe_with", sent),
            ...confidence("same_scribe_with")
          }
        ))
      } else {
        rows.push(edge(
          "Manuscript", l.key.record, "MENTIONS", "Name", sameScribe.value,
          {
            kind: "shelfmark",
            spanStart: sameScribe.start,
            spanEnd: sameScribe.end,
            spanSource: sameScribe.source,
            ...evidence("same_scribe_with", sent),
            ...confidence("same_scribe_with")
          }
        ))
      }
    }

    /**
     * A shelfmark: how a catalogue names a manuscript. A value that
     * names one is not a work. The claim such a value carries belongs
     * to the manuscript it names, and the citation field already
     * carries it, so the row would be a second reading of one fact.
     */
    const MANUSCRIPT_NAME = new RegExp(
      ["\\b(?:Add\\.?\\s*MS\\s*\\d+|Add\\.\\s*\\d+|(?:MSS|Mss)\\s+[A-Za-z][A-Za-z. ]*?\\d+",
        "IO\\s+Islamic\\s*\\d+|Or\\s*\\d+)"].join("")
    )

    const listRelations: Array<readonly [string, string, string | null]> = [
      ["works", "CONTAINS", null],
      ["versions", "SAID_TO_BE", null],
      ["places", "MENTIONS", "place"],
      ["persons", "MENTIONS", "person"]
    ]
    for (const [f, relation, kind] of listRelations) {
      for (const { value: item, start: s, end: e, source: src } of lists.get(f) ?? []) {
        if (relation !== "MENTIONS" && MANUSCRIPT_NAME.test(item)) {
          failures.push(failure(base, "names_a_manuscript", `${f}: ${clip(item, 80)}`))
          continue
        }
        const sent = sentenceOf(state, s)
        const props: { [key: string]: PropValue } = {}
        if (kind !== null) props["kind"] = kind
        if (relation === "SAID_TO_BE") props["asPrinted"] = item
        rows.push(edge(
          "Manuscript",
          l.key.record,
          relation,
          relation !== "MENTIONS" ? "Text" : "Name",
          item,
          {
            spanStart: s,
            spanEnd: e,
            spanSource: src,
            ...props,
            ...evidence(f, sent),
            ...confidence(f)
          }
        ))
      }
    }
  }
  return { rows, failures }
}

export const edge = (
  src_label: string,
  src_name: string,
  relation: string,
  tgt_label: string,
  tgt_name: string,
  props: { readonly [key: string]: PropValue }
): Row => ({
  origin: "inferred",
  dataset: "british-library",
  src_label,
  src_name,
  relation,
  tgt_label,
  tgt_name,
  props
})
