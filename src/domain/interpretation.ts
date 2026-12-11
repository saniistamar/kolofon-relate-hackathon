/**
 * Layer 2 — the interpretation: what one value at one place may be
 * read as, beyond the label of its field (kolofon/004 D1, checkpoint
 * 03 section 6). It never leaves its input: one value, at one place,
 * by one source, with the source and the confidence on every
 * interpretation.
 *
 * The mentions come from the read cache by rule B (checkpoint 03,
 * 5.2): an answer with a span gives one mention at that span; an
 * answer without a span gives one mention at each place where the
 * string sits as a whole word, with no letter or digit on either
 * side. The spans of the cache count inside the state the read took;
 * each state occurs in its field, so every mention carries its
 * address in the field: one Record, one field, a start and an end
 * (checkpoint 02, 4.3).
 *
 * The patterns read the form of one value and return the places in
 * it (checkpoint 03, 6.4). Five carry the checkpoint's evidence — a
 * title of office, a gloss in brackets, the title word of a monk, a
 * shelfmark after "Cf.", a year of four digits — and the sixth,
 * `collection_of`, is the default of the plan (DECISIONS.md K07). A
 * pattern needs nothing from outside the value. A pattern gives
 * confidence 1.0, and its source names the pattern and its version.
 *
 * A Mention is a node: the Record reaches it (MENTIONS), it reaches a
 * Name (HAS_STRING), and it reaches a Term (INTERPRETED_AS). A Name
 * has no kind: the kind rides on the interpretation at the mention.
 * The store's declared model (ontology.yaml) carries the property
 * keys of every row written here; nothing declares them twice.
 */
import type { Table } from "./native.ts"
import { asProp, failure, type Failure, type PropValue, type Row } from "./rows.ts"
import { sentencesWithSpans, type CacheLine } from "./readings.ts"
import { stated, type SchemaDef } from "./schema.ts"
import { NOUN_OF } from "./resolution/kind-by-structure.ts"
import type { Json } from "./json.ts"

export const PATTERN_VERSION = 1

/** The sources of an interpretation, as ontology.yaml names them:
 *  the line of the read, or the pattern and its version. */
export const readSource = (l: CacheLine): string =>
  `read:${l.key.class}:${l.key.record}#${l.key.index}:${l.key.state_hash}`

export const patternSource = (pattern: string): string =>
  `pattern:${pattern}@${PATTERN_VERSION}`

/** The Library prose fields: the three the reads and the patterns cover. */
const LIBRARY_FIELDS = [
  "custodial_history",
  "source_of_acquisition",
  "scope_and_content"
] as const

/** The input each pattern reads (checkpoint 03, 6.4): the dataset and
 *  the fields the pattern was made from. Law 3 reads this declaration:
 *  an interpretation of a pattern lies in its pattern's input. */
export const PATTERN_INPUTS: Readonly<Record<string, {
  readonly dataset: string
  readonly fields: ReadonlyArray<string>
}>> = {
  ruler_title: { dataset: "british-library", fields: LIBRARY_FIELDS },
  gloss: { dataset: "british-library", fields: LIBRARY_FIELDS },
  cf_shelfmark: { dataset: "british-library", fields: LIBRARY_FIELDS },
  year: { dataset: "british-library", fields: LIBRARY_FIELDS },
  collection_of: { dataset: "british-library", fields: LIBRARY_FIELDS },
  monk: { dataset: "dreamsea", fields: ["copyist", "colophon"] }
}

/** The terms whose source gives a value of its own: a date or a
 *  shelfmark in the form the source printed (checkpoint 03, 6.3). */
const VALUE_TERMS: ReadonlySet<string> = new Set([
  "date_as_written",
  "copied_date_as_written",
  "cited_shelfmarks"
])

interface Interpretation {
  readonly term: string
  readonly source: string
  readonly confidence: PropValue
  readonly value?: string | undefined
}

interface MentionAcc {
  readonly record: string
  readonly dataset: string
  readonly field: string
  readonly start: number
  readonly end: number
  readonly string: string
  readonly interps: Array<Interpretation>
}

/** One reading of one place, as the table form holds it. */
export interface InterpretationView {
  readonly term: string
  readonly source: string
  readonly confidence: PropValue
  readonly value: string | undefined
}

/** One mention of one place, with the readings on it: the
 *  interpretation layer in table form, before the graph. The store
 *  reads the rows below; the table view reads these. */
export interface MentionView {
  readonly dataset: string
  readonly record: string
  readonly field: string
  readonly start: number
  readonly end: number
  readonly string: string
  readonly interpretations: ReadonlyArray<InterpretationView>
}

export interface InterpretationStats {
  /** distinct mentions, read sources and patterns together */
  readonly mentions: number
  /** the interpretations on the mentions */
  readonly interpretations: number
  /** mentions and interpretations by source: `read:<class>` or `pattern:<name>` */
  readonly bySource: Record<string, number>
  /** the values the reads returned, as printed — the anchor set of the gloss */
  readonly readValues: Array<string>
  /** failures by kind */
  readonly failuresByKind: Record<string, number>
}

export interface InterpretationResult {
  readonly rows: Array<Row>
  readonly failures: Array<Failure>
  readonly stats: InterpretationStats
  /** the mentions with their readings, in the order the rows carry
   *  them: the table form of the layer */
  readonly mentions: ReadonlyArray<MentionView>
}

const isWordChar = /[\p{L}\p{N}]/u

/** Rule B: the places where `value` sits as a whole word, with no
 *  letter or digit on either side (checkpoint 03, 6.6). */
export const wholeWordPlaces = (state: string, value: string): Array<number> => {
  const out: Array<number> = []
  let i = state.indexOf(value)
  while (i >= 0) {
    const before = i > 0 ? state[i - 1]! : ""
    const after = i + value.length < state.length ? state[i + value.length]! : ""
    if (!isWordChar.test(before) && !isWordChar.test(after)) out.push(i)
    i = state.indexOf(value, i + 1)
  }
  return out
}

/** A model span the cache vouches for: the state sliced at the span is
 *  the value. The four spans that start after a letter stay, because
 *  they come from the model (checkpoint 02, 6.2). */
const modelSpan = (
  state: string,
  value: string,
  span: unknown
): [number, number] | undefined => {
  if (!Array.isArray(span) || span.length !== 2) return undefined
  const [s, e] = span as Array<unknown>
  if (typeof s !== "number" || typeof e !== "number") return undefined
  if (!Number.isInteger(s) || !Number.isInteger(e)) return undefined
  if (!(0 <= s && s < e && e <= state.length)) return undefined
  if (state.slice(s, e) !== value) return undefined
  return [s, e]
}

interface Answer {
  readonly value: unknown
  readonly span?: unknown
  readonly spans?: unknown
  readonly confidence?: Json
  readonly confidences?: Json
}

const answerConfidence = (a: Answer, i: number): PropValue => {
  if (Array.isArray(a.confidences)) {
    const c = a.confidences[i]
    if (typeof c === "number") return c
  }
  return asProp(a.confidence)
}

export const interpretationRows = (
  lines: Array<CacheLine>,
  schema: SchemaDef,
  bl: Table,
  ds: Table,
  colophon?: { readonly schema: SchemaDef; readonly lines: Array<CacheLine> }
): InterpretationResult => {
  const rows: Array<Row> = []
  const failures: Array<Failure> = []
  const note = (kind: string, detail: string, l: CacheLine, dataset: string): void => {
    failures.push(failure(
      { dataset, class: l.key.class, record: l.key.record, index: l.key.index },
      kind,
      detail
    ))
  }

  // --- the mentions: one accumulator per place ------------------------------
  const acc = new Map<string, MentionAcc>()
  const bySource: Record<string, number> = {}
  const readValues = new Set<string>()
  const bump = (k: string): void => {
    bySource[k] = (bySource[k] ?? 0) + 1
  }

  const put = (
    m: Omit<MentionAcc, "interps">,
    interp: Interpretation,
    sourceKey: string
  ): void => {
    const name = `${m.record}|${m.field}|${m.start}|${m.end}`
    let slot = acc.get(name)
    if (slot === undefined) {
      slot = { ...m, interps: [] }
      acc.set(name, slot)
    }
    slot.interps.push(interp)
    bump(sourceKey)
  }

  // --- the reads (rule B) ----------------------------------------------------
  const blByRef = new Map<string, { readonly [c: string]: string }>()
  for (const r of bl) {
    const ref = (r["reference"] ?? "").trim()
    if (ref !== "") blByRef.set(ref, r)
  }

  /**
   * One cache's answers into mentions, by rule B. The cache lines name
   * their class; the class names the field the state was read from; the
   * record's row supplies the field's text, so every span lands inside
   * the text the store holds. The dataset is the cache's own: the
   * Library's prose is british-library, the colophon read's is the
   * dataset its schema declares (kolofon/004 D16: a read's values enter
   * layer 2 like any other, with their source and their confidence).
   */
  const collect = (
    cache: Array<CacheLine>,
    readSchema: SchemaDef,
    dataset: string,
    rowsByRecord: ReadonlyMap<string, { readonly [c: string]: string }>
  ): void => {
    for (const l of cache) {
      if (l.status !== 200) continue
      const resp = l.response
      if (typeof resp !== "object" || resp === null || Array.isArray(resp)) continue
      const answersRaw = (resp as { [k: string]: unknown })["answers"]
      if (typeof answersRaw !== "object" || answersRaw === null || Array.isArray(answersRaw)) {
        continue
      }
      const cls = readSchema.classes.find((c) => c.name === l.key.class)
      if (cls === undefined) continue
      const answers = answersRaw as { [k: string]: unknown }
      const state = l.request.state
      const rec = rowsByRecord.get(l.key.record)
      const fieldText = rec !== undefined ? (rec[cls.recordField] ?? "") : ""
      // the state's offset in its field: a sentence-grain state sits at
      // the sentence the cache read; a record-grain state is the field
      let offset = -1
      if (cls.grain === "sentence") {
        for (const s of sentencesWithSpans(fieldText)) {
          if (s.text === state) {
            offset = s.start
            break
          }
        }
        if (offset < 0) {
          const i = fieldText.indexOf(state)
          if (i >= 0) offset = i
        }
      } else {
        offset = fieldText === state ? 0 : fieldText.indexOf(state)
      }
      if (offset < 0) {
        note("state_not_in_field", `${cls.recordField}: ${l.key.record}`, l, dataset)
        continue
      }

      const record = `${dataset}:${l.key.record}`
      for (const f of cls.fields) {
        const a = answers[f.name] as Answer | undefined
        if (a === undefined || typeof a !== "object") continue
        const values: Array<unknown> = f.type === "list"
          ? (Array.isArray(a.value) ? a.value : [])
          : [a.value]
        for (let i = 0; i < values.length; i++) {
          const raw = values[i]!
          if (raw === null || raw === undefined || raw === "") continue
          if (typeof raw !== "string") {
            note("bad_type", `${f.name}`, l, dataset)
            continue
          }
          const value = raw.trim()
          if (!stated(value)) {
            note("not_stated", `${f.name}: ${value.slice(0, 60)}`, l, dataset)
            continue
          }
          // the places: a model span, or the whole-word places (rule B)
          const span = f.type === "list"
            ? (Array.isArray(a.spans) ? a.spans[i] : undefined)
            : a.span
          const places: Array<[number, number]> = []
          const ms = modelSpan(state, value, span)
          if (ms !== undefined) {
            places.push([offset + ms[0], offset + ms[1]])
          } else if (state.includes(value)) {
            for (const p of wholeWordPlaces(state, value)) {
              places.push([offset + p, offset + p + value.length])
            }
          } else {
            note("value_not_in_text", `${f.name}: ${value.slice(0, 120)}`, l, dataset)
            continue
          }
          readValues.add(value)
          const conf = answerConfidence(a, i)
          const src = readSource(l)
          for (const [start, end] of places) {
            put(
              { record, dataset, field: cls.recordField, start, end, string: value },
              {
                term: f.name,
                source: src,
                confidence: conf,
                ...(VALUE_TERMS.has(f.name) ? { value } : {})
              },
              `read:${l.key.class}`
            )
          }
        }
      }
    }
  }

  collect(lines, schema, "british-library", blByRef)

  // the colophon reads: the round over the DREAMSEA colophons that hold
  // Latin letters only, under schema-colophon.toml. The state is the
  // colophon's own text (grain record), so a span indexes the colophon
  // text, and the mention's place holds its string. The terms are the
  // register's: signature, checker, act_of_copying.
  if (colophon !== undefined) {
    const meta = colophon.schema.meta
    const dataset = meta?.dataset ?? "dreamsea"
    const keyColumn = meta?.key ?? "msid"
    const dsByKey = new Map<string, { readonly [c: string]: string }>()
    for (const r of ds) {
      const k = (r[keyColumn] ?? "").trim()
      if (k !== "") dsByKey.set(k, r)
    }
    collect(colophon.lines, colophon.schema, dataset, dsByKey)
  }

  // --- the patterns ------------------------------------------------------------
  // The Library prose fields are LIBRARY_FIELDS, above.
  const collectionWords = collectionWordsOf(bl)

  for (const r of bl) {
    const ref = (r["reference"] ?? "").trim()
    if (!stated(ref)) continue
    const record = `british-library:${ref}`
    for (const field of LIBRARY_FIELDS) {
      const text = r[field] ?? ""
      if (text === "") continue
      for (const h of rulerTitlePattern(text)) {
        put({ record, dataset: "british-library", field, start: h.start, end: h.end, string: text.slice(h.start, h.end) },
          { term: "ruler_title", source: patternSource("ruler_title"), confidence: 1 },
          "pattern:ruler_title")
      }
      for (const h of glossPattern(text)) {
        put({ record, dataset: "british-library", field, start: h.start, end: h.end, string: text.slice(h.start, h.end) },
          { term: h.term, source: patternSource("gloss"), confidence: 1 },
          "pattern:gloss")
      }
      for (const h of cfShelfmarkPattern(text, collectionWords)) {
        put({ record, dataset: "british-library", field, start: h.start, end: h.end, string: text.slice(h.start, h.end) },
          { term: "cited_shelfmarks", source: patternSource("cf_shelfmark"), confidence: 1, value: text.slice(h.start, h.end) },
          "pattern:cf_shelfmark")
      }
      for (const h of yearPattern(text)) {
        put({ record, dataset: "british-library", field, start: h.start, end: h.end, string: text.slice(h.start, h.end) },
          { term: "date_as_written", source: patternSource("year"), confidence: 1, value: text.slice(h.start, h.end) },
          "pattern:year")
      }
      for (const h of collectionPattern(text)) {
        put({ record, dataset: "british-library", field, start: h.start, end: h.end, string: text.slice(h.start, h.end) },
          { term: "collection_of", source: patternSource("collection_of"), confidence: 1 },
          "pattern:collection_of")
      }
    }
  }

  // The title word of a monk or a novice: DREAMSEA copyist and colophon.
  for (const r of ds) {
    const msid = (r["msid"] ?? "").trim()
    if (!stated(msid)) continue
    const record = `dreamsea:${msid}`
    for (const [field, text] of [
      ["copyist", r["copyist"] ?? ""],
      ["colophon", r["colophon"] ?? ""]
    ] as Array<readonly [string, string]>) {
      if (text === "") continue
      for (const h of monkPattern(text)) {
        put({ record, dataset: "dreamsea", field, start: h.start, end: h.end, string: text.slice(h.start, h.end) },
          { term: "monk", source: patternSource("monk"), confidence: 1 },
          "pattern:monk")
      }
    }
  }

  // --- the rows ---------------------------------------------------------------
  const mentionNames = Array.from(acc.keys()).sort()
  const mentions: Array<MentionView> = []
  let interps = 0
  for (const name of mentionNames) {
    const m = acc.get(name)!
    mentions.push({
      dataset: m.dataset,
      record: m.record,
      field: m.field,
      start: m.start,
      end: m.end,
      string: m.string,
      interpretations: m.interps.map((i) => ({
        term: i.term,
        source: i.source,
        confidence: i.confidence,
        value: i.value
      }))
    })
    rows.push(nodeRow("Mention", name, m.dataset, {
      field: m.field,
      start: m.start,
      end: m.end
    }))
    rows.push(edgeRow(m.dataset, "Record", m.record, "MENTIONS", "Mention", name, {
      origin: "inferred",
      field: m.field
    }))
    rows.push(edgeRow(m.dataset, "Mention", name, "HAS_STRING", "Name", m.string, {
      origin: "inferred",
      field: m.field
    }))
    for (const interp of m.interps) {
      interps += 1
      rows.push(edgeRow(m.dataset, "Mention", name, "INTERPRETED_AS", "Term", interp.term, {
        source: interp.source,
        confidence: interp.confidence,
        ...(interp.value !== undefined ? { value: interp.value } : {})
      }))
    }
  }
  // the register's nouns are the store's declared Terms (checkpoint 04,
  // 6.5): layer 2 writes the vocabulary, so the resolution layer adds
  // relations only and the count of every label is the same before and
  // after it runs (law 5).
  for (const noun of Array.from(new Set(Object.values(NOUN_OF))).sort()) {
    rows.push(nodeRow("Term", noun, "register", {}))
  }

  const failuresByKind: Record<string, number> = {}
  for (const f of failures) failuresByKind[f.kind] = (failuresByKind[f.kind] ?? 0) + 1

  return {
    rows,
    failures,
    mentions,
    stats: {
      mentions: acc.size,
      interpretations: interps,
      bySource,
      readValues: Array.from(readValues).sort(),
      failuresByKind
    }
  }
}

// --- the six patterns ---------------------------------------------------------
// Each pattern reads the form of one value and returns the places in
// it. A pattern needs nothing from outside the value; the word lists
// below are the pattern's own declaration, as checkpoint 03, 6.4
// prints them.

interface PatternHit {
  readonly start: number
  readonly end: number
  readonly term: string
}

/** A title of office: "Raja", "Rajah", "Panembahan", "Pangeran",
 *  "Sultan" and "Adipati", with the words that follow ("of
 *  Buleleng", "of Sumenep"). */
const RULER_TITLE_RE =
  /\b(Raja|Rajah|Panembahan|Pangeran|Sultan|Adipati)(?:\s+of\s+[\p{L}\p{M}]+)?/gu

const rulerTitlePattern = (text: string): Array<PatternHit> => {
  const out: Array<PatternHit> = []
  for (const m of text.matchAll(RULER_TITLE_RE)) {
    if (m.index === undefined) continue
    out.push({ start: m.index, end: m.index + m[0].length, term: "ruler_title" })
  }
  return out
}

/** A gloss in square brackets: a word of letters, then a bracket that
 *  holds a word of letters (checkpoint 03, 6.4: the tighter form).
 *  The word before the bracket is `glossed`, the word in the bracket
 *  is `gloss`. The word is a full token: no letter, mark, apostrophe
 *  or hyphen sits inside it. */
const GLOSSED_RE = /(?<![\p{L}\p{M}'’-])[\p{L}\p{M}]{2,}(?=[\s]+\[[^\]]*\])/gu
const isGlossWord = (w: string): boolean => /^[\p{L}\p{M}]{2,}$/u.test(w)

const glossPattern = (text: string): Array<PatternHit> => {
  const out: Array<PatternHit> = []
  for (const m of text.matchAll(GLOSSED_RE)) {
    if (m.index === undefined) continue
    const word = m[0]
    if (!isGlossWord(word)) continue
    const bracket = text.indexOf("[", m.index + word.length)
    if (bracket < 0) continue
    const close = text.indexOf("]", bracket)
    if (close < 0) continue
    const gloss = text.slice(bracket + 1, close)
    if (!isGlossWord(gloss) || /[\s]/u.test(gloss)) continue
    out.push({ start: m.index, end: m.index + word.length, term: "glossed" })
    out.push({ start: bracket + 1, end: bracket + 1 + gloss.length, term: "gloss" })
  }
  return out
}

/** The title word of a monk or a novice, word-bounded anywhere in the
 *  value (checkpoint 03, 7.4). The word list is the pattern's own
 *  declaration. */
const MONK_TITLES = [
  "Bhikkhu", "Bhikkhuni", "Bhikkhunī", "Phikkhu",
  "Monk", "Phra", "Novice", "novice",
  "Sāmaṇera", "Sāmanera", "Samanera", "Samanen", "Samaner",
  "Sathu", "Khruba"
] as const

const MONK_RE = new RegExp(
  `(?<![\\p{L}\\p{M}])(${MONK_TITLES.join("|")})(?![\\p{L}\\p{M}])`,
  "gu"
)

const monkPattern = (text: string): Array<PatternHit> => {
  const out: Array<PatternHit> = []
  for (const m of text.matchAll(MONK_RE)) {
    if (m.index === undefined) continue
    out.push({ start: m.index, end: m.index + m[0].length, term: "monk" })
  }
  return out
}

/** A shelfmark after "Cf.": the run that follows, up to a comma, a
 *  semicolon, a closing bracket at its own depth, or a sentence
 *  period — a period cuts when the next letter is not a digit, so the
 *  dot of "MSS Jav. 58" stays and the dot of "Java 16. The" cuts.
 *  The run must start with a collection word of the dataset and carry
 *  a number (checkpoint 03, 6.4). */
const cfShelfmarkPattern = (text: string, words: ReadonlySet<string>): Array<PatternHit> => {
  const out: Array<PatternHit> = []
  for (const m of text.matchAll(/\bCf\.\s*/gu)) {
    if (m.index === undefined) continue
    const from = m.index + m[0].length
    let end = from
    let depth = 0
    while (end < text.length) {
      const ch = text[end]!
      if (ch === "," || ch === ";" || ch === "]") break
      if (ch === "(") depth += 1
      if (ch === ")" && depth === 0) break
      if (ch === ")") depth -= 1
      if (ch === "." && /\s/.test(text[end + 1] ?? "")) {
        const next = text.slice(end + 1).match(/^\s*(\S)/)
        if (next === null || !/\d/.test(next[1] ?? "")) break
      }
      end += 1
    }
    const raw = text.slice(from, end).replace(/[.\s)]+$/u, "")
    const run = raw.trim()
    if (run === "") continue
    const first = run.split(/\s+/)[0]!.replace(/\./g, "")
    if (!words.has(first)) continue
    if (!/\d/.test(run)) continue
    const start = from + raw.indexOf(run)
    out.push({ start, end: start + run.length, term: "cited_shelfmarks" })
  }
  return out
}

/** A year of four digits, from 1500 to 2029, alone in its run
 *  (checkpoint 03, 6.4; the shape item 35 declares). */
const YEAR_RE = /(?<![\p{L}\p{N}])(1[5-9]\d{2}|20[0-2]\d)(?![\p{L}\p{N}])/gu

const yearPattern = (text: string): Array<PatternHit> => {
  const out: Array<PatternHit> = []
  for (const m of text.matchAll(YEAR_RE)) {
    if (m.index === undefined) continue
    out.push({ start: m.index, end: m.index + m[0].length, term: "date_as_written" })
  }
  return out
}

/** "X collection": a run of capitalized words ending in "collection"
 *  (DECISIONS.md K07 — the default of the plan, not a checkpoint). */
const collectionPattern = (text: string): Array<PatternHit> => {
  const out: Array<PatternHit> = []
  const toks = Array.from(text.matchAll(/\S+/g)).map((m) => ({
    text: m[0],
    i: m.index ?? 0
  }))
  for (let k = 0; k < toks.length; k++) {
    const t = toks[k]!
    const word = /[\p{P}]*collection/iu.exec(t.text)
    if (word === null || !t.text.toLowerCase().endsWith("collection")) continue
    let first = k
    for (let j = k - 1; j >= 0 && k - j < 4; j--) {
      const p = toks[j]!
      const gap = text.slice(p.i + p.text.length, toks[j + 1]!.i)
      if (!/^\s+$/u.test(gap)) break
      if (!/^[\p{Lu}]/u.test(p.text)) break
      first = j
    }
    if (first === k) continue
    const start = toks[first]!.i
    const end = t.i + word.index + word[0].length
    out.push({ start, end, term: "collection_of" })
  }
  return out
}

// --- rows ----------------------------------------------------------------------

/** The first words of the Library identifiers: the collection words
 *  the Cf. pattern reads (checkpoint 04, 5.6). */
export const collectionWordsOf = (bl: Table): ReadonlySet<string> => {
  const words = new Set<string>()
  for (const r of bl) {
    const ref = (r["reference"] ?? "").trim()
    if (ref === "") continue
    words.add(ref.split(/\s+/)[0]!.replace(/\./g, ""))
  }
  return words
}

const nodeRow = (
  label: string,
  name: string,
  dataset: string,
  props: { readonly [k: string]: PropValue }
): Row => ({
  origin: "native",
  dataset,
  src_label: label,
  src_name: name,
  relation: null,
  tgt_label: null,
  tgt_name: null,
  props
})

const edgeRow = (
  dataset: string,
  srcLabel: string,
  srcName: string,
  relation: string,
  tgtLabel: string,
  tgtName: string,
  props: { readonly [k: string]: PropValue }
): Row => ({
  origin: "native",
  dataset,
  src_label: srcLabel,
  src_name: srcName,
  relation,
  tgt_label: tgtLabel,
  tgt_name: tgtName,
  props
})
