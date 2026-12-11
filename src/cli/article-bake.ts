/**
 * The article's bake: `kolofon article build` reads the store, the
 * acts and the query book, and writes article/data/acts.json — the
 * page's only source of numbers (kolofon/004 D6).
 *
 * D3: the bake reads a store it built itself — a snapshot copied once
 * from kolofon.rl into article/node_modules/.bake/, so no other
 * process's half-written file can be read. The snapshot's digest must
 * equal the digest the store build recorded; a mismatch is a loud
 * refusal. The snapshot is removed when the bake ends.
 *
 * The statements in acts.json are the query files' statements, copied:
 * the file's text with its // header lines stripped and trimmed,
 * exactly as the article's lint compares them. `fixture: false` arms
 * the lint's two idle checks. No number is typed here: every number
 * comes from the store, from the manifest, or from the query's own
 * result. The editorial text — a panel's note, a thread's pin, the
 * datasets' display names — is prose, and it is the bake's to carry.
 */

import { Command } from "effect/cli"
import { Console, Effect } from "effect"
import { FileSystem } from "effect"
import { Path } from "effect"
import { parseManifest } from "../domain/manifest.ts"
import { parseOntology } from "../domain/ontology.ts"
import { parseCsvRows } from "../platform/csv.ts"
import { cmpStr, parseJson, type Json } from "../domain/json.ts"
import { EMPTY_REASON, unrecognizedFindings } from "../domain/questions.ts"
import { KolofonPaths } from "../platform/paths.ts"
import { Relate, RelateError } from "../platform/relate.ts"
import { findingsJson, modelLintFindings, sortedJson } from "./main.ts"
import { digestOf } from "./store-queries.ts"
import { parseActsDoc, parseQueryRecord, type ActsDoc, type QueryRecord } from "./query-book.ts"

// --- the bake's small helpers -------------------------------------------------

interface BakeRow {
  readonly [k: string]: Json
}

interface MapperContext {
  /** The field's own text, from the dataset's table. */
  readonly fieldTextOf: (record: string, field: string) => string | undefined
  /** The Library's record count, from bl_record.csv. */
  readonly blRecordCount: number
}

interface Mapped {
  readonly shape: string
  readonly result: Json
  readonly numbers?: Array<{ value: number; rule: string }>
  readonly quote?: { text: string; record: string; field: string; place: string }
}

/** The same prose parser the article's page and lint run: comments go,
 *  front matter becomes fields, blank lines split paragraphs. */
const parseArticleDoc = (
  text: string
): { fields: Map<string, string>; paragraphs: Array<string> } => {
  const body0 = text.replace(/\r\n/g, "\n").replace(/<!--[\s\S]*?-->/g, "").trim()
  const fields = new Map<string, string>()
  let body = body0
  if (body.startsWith("---")) {
    const end = body.indexOf("---", 3)
    if (end > 0) {
      for (const line of body.slice(3, end).split("\n")) {
        const at = line.indexOf(":")
        if (at > 0) fields.set(line.slice(0, at).trim(), line.slice(at + 1).trim())
      }
      body = body.slice(end + 3)
    }
  }
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)
  return { fields, paragraphs }
}

const cellText = (v: Json | undefined): string => {
  if (v === null || v === undefined) return ""
  if (Array.isArray(v)) return v.map((x) => cellText(x)).join(" · ")
  if (typeof v === "object") return JSON.stringify(v)
  return String(v)
}

const shortRecord = (record: string): string => {
  const at = record.indexOf(":")
  return at < 0 ? record : record.slice(at + 1)
}

const num = (v: Json | undefined): number => (typeof v === "number" ? v : Number(v ?? 0))

/** $param becomes the string its value spells, byte for byte. */
const withParams = (statement: string, params: Record<string, string>): string => {
  let out = statement
  for (const [k, v] of Object.entries(params)) {
    const needle = `$${k}`
    if (!out.includes(needle)) continue
    out = out.split(needle).join(JSON.stringify(v))
  }
  return out
}

/* The sentence that carries a span, cut from the field's own text. */
const cutSentence = (text: string, start: number, end: number): string => {
  if (start < 0 || end > text.length || start >= end) {
    return text.length > 400 ? text.slice(0, 397) + "…" : text
  }
  const closes = /[.!?](\s|$)/g
  let from = 0
  for (const m of text.matchAll(closes)) {
    if ((m.index ?? 0) >= start) break
    from = (m.index ?? 0) + m[0].length
  }
  let to = text.length
  for (const m of text.matchAll(closes)) {
    if ((m.index ?? 0) + m[0].length >= end) {
      to = (m.index ?? 0) + m[0].length
      break
    }
  }
  const cut = text.slice(from, to).trim()
  return (from > 0 ? "… " : "") + (cut.length > 400 ? cut.slice(0, 397) + "…" : cut) + (to < text.length ? " …" : "")
}

const asRows = (
  rows: ReadonlyArray<BakeRow>,
  head: ReadonlyArray<string>,
  pick: (r: BakeRow) => Array<string>
): Mapped => ({ shape: "rows", result: { head: [...head], rows: rows.map(pick) } })

// --- the editorial prose the bake carries -------------------------------------

const DATASETS: ReadonlyArray<{ prefix: string; name: string; display: string }> = [
  { prefix: "bl_", name: "british-library", display: "British Library, Additional Manuscripts" },
  { prefix: "dreamsea_", name: "dreamsea", display: "DREAMSEA" },
  { prefix: "wikisource_", name: "wikisource", display: "Balinese Wikisource" },
  { prefix: "wikidata_", name: "wikidata", display: "Wikidata" },
  { prefix: "kb_", name: "kb-gazetteer", display: "The gazetteer" }
]

const datasetOfTable = (table: string): string | undefined =>
  DATASETS.find((d) => table.startsWith(d.prefix))?.name

/* The note a panel prints: what the evidence does not establish, from
   the concept notes' own lists and the narrative's "state it" lines. */
const NOTES: Readonly<Record<string, string>> = {
  N01: "The object on this page is drawn from the catalogue row; nobody in this project has held the book.",
  Q14: "One text, as the catalogue indexes it. Whether the leaves hold more than the catalogue says is not established.",
  N02: "A title shared is not a work shared: the store joins the exact string and holds the near spellings apart.",
  Q04: "Reading the gift's sentences as one event is an inference. The catalogue never says the books travelled together.",
  Q10: "A mention names a string; which person or title it means is a reading, and the reading carries its source and confidence.",
  N03: "Each dataset dates differently: a sentence, a column, a statement. The kind beside the count says which.",
  N04: "A fold is the resolution layer's proposal, printed with its basis. A person decides; nothing merges either way.",
  N05: "A refusal is the resolution layer holding two strings apart. The ledger can accept or reject a lead.",
  Q01: "A citation joins records through a string in the prose; it does not establish that one manuscript was copied from another.",
  Q02: "The finder asked for a shape and one cluster answered. That the cluster's manuscripts share an event is not established.",
  Q03: "The notes are the catalogue's and its scholars' voices, quoted as written; the crossing is theirs, not ours.",
  N06: "A shelfmark in the prose reaches an identifier by its form; the reach is the string's, not a librarian's.",
  Q05: "A title of office names a role, not a person. The catalogue gives no name for most givers.",
  Q12: "A place the prose names is a mention; its reading carries the source and the confidence.",
  Q19: "One string answers for several places; the store joins the exact string and holds the near spellings apart.",
  Q20: "The place and the year ride the same sentence; that the copy was made in that year at that place is the catalogue's claim.",
  Q13: "A prose place reaching another dataset's holdings is a lead, not a join.",
  N07: "The chain ends where the evidence ends: the panel says how many identifiers the last step answers to.",
  Q09: "The catalogue's tying words hedge: according to, a copy, said to be. The page quotes them as written.",
  Q08: "A work is one Name with the names that fold to it; that two records carry the same text is not established.",
  N08: "A dataset holds a title after the fold; the fold is the resolution layer's proposal, printed with its basis.",
  Q06: "A party to a transfer is a reading of the prose. The count depends on the rule, and the rule is printed.",
  Q11: "A person the record names is a mention with a reading; the store holds no person nodes.",
  Q18: "No provenance at all means no mention in the two provenance fields. A history the catalogue does not print stays unknown.",
  N09: "The three counts are three rules; the page prints each with the rule that counts it.",
  N17: "The diaries are runs of one court's record-keeping; whether the runs overlap is not established.",
  Q07: "A copyist is a column's value; the store holds no biography.",
  Q15: "The answer comes from the columns and the colophon the dataset carries; the stretch's reads would join more.",
  Q16: "Two records share a copyist's string; the string is the join, and it is the catalogue's spelling.",
  Q17: "Two calendars, as the dataset prints them. The era of the native year is not identified here.",
  N10: "A copyist's spellings resolve by the resolution layer's proposal; a person decides.",
  N11: "The colophon is quoted as written, in the dataset's own transcription; it is not translated here.",
  N12: "The store uses a string as a title, a place, a person, an identifier; the use rides the reading, not the string.",
  N13: "Two datasets hold one identifier; the store does not merge the records.",
  N14: "Counts by dataset and by country, as the datasets print them; the store adds nothing.",
  N15: "Every mention of the giver carries a title reading and none carries a person's name.",
  N16: "By title and by subject, none of the fifty-nine names the epic or the law book. The two collections are private and living: counts only.",
  Q21: "A cited shelfmark in a collection we have not read stays a string; the citation is the catalogue's.",
  Q22: "A failed join is the store saying it does not know; the reason is printed beside the string.",
  Q23: "The record says it in its own prose; the page quotes it as written."
}

/* The sentence each act's thread starts at, from the act's own prose. */
const PINS: Readonly<Record<number, string>> = {
  1: "On the inside of the front cover, in the owner's own hand, the book says what happened to it.",
  2: "The two verbs hide the fact from a search: one book was “presented”, the other “given”.",
  3: "This is the part where the graph does something a catalogue cannot.",
  4: "How does a machine see any of this?",
  5: "The chain runs in steps, and the page draws it as a line",
  6: "Then the epic is elsewhere.",
  7: "Twenty-eight years after the gift, the Museum buys a collection.",
  8: "A century after the gift, manuscripts were still being made, and their last leaves say who made them.",
  9: "Step back.",
  10: "The Raja has a title and no name."
}

// --- the mappers: one per query of the book -----------------------------------

const MAPPERS: Readonly<
  Record<string, (rows: ReadonlyArray<BakeRow>, record: QueryRecord, ctx: MapperContext) => Mapped>
> = {
  N01: (rows) =>
    asRows(rows, ["Kind", "Of", "Target", "Field", "Origin", "The string"], (r) => [
      cellText(r["kind"]),
      cellText(r["target_label"]),
      cellText(r["target"]),
      cellText(r["field"]),
      cellText(r["origin"]),
      cellText(r["string"])
    ]),
  Q14: (rows) => asRows(rows, ["How", "Text"], (r) => [cellText(r["how"]), cellText(r["text"])]),
  N02: (rows) =>
    asRows(rows, ["Dataset", "Record", "Matched as", "How"], (r) => [
      cellText(r["dataset"]),
      shortRecord(cellText(r["record"])),
      cellText(r["matched_as"]),
      cellText(r["how"])
    ]),
  Q04: (rows) =>
    asRows(rows, ["Record", "Giver", "Receiver", "Year as written"], (r) => [
      shortRecord(cellText(r["record"])),
      cellText(r["giver"]),
      cellText(r["receiver"]),
      cellText(r["year"])
    ]),
  Q10: (rows, _record, ctx) => ({
    shape: "rows",
    result: {
      head: ["Record", "Dataset", "Field", "The sentence"],
      rows: rows.map((r) => {
        const record = cellText(r["record"])
        const field = cellText(r["field"])
        const text = ctx.fieldTextOf(record, field) ?? ""
        const sentence = cutSentence(text, num(r["place_start"]), num(r["place_end"]))
        return [shortRecord(record), cellText(r["dataset"]), field, sentence]
      })
    }
  }),
  N03: (rows) =>
    asRows(rows, ["What carries it", "Record", "As printed"], (r) => [
      cellText(r["kind"]),
      shortRecord(cellText(r["record"])),
      cellText(r["as_printed"])
    ]),
  N04: (rows, record) => {
    const hub = record.params["name"] ?? ""
    const children = rows
      .filter((r) => cellText(r["direction"]) === "resolves_to")
      .map((r) => ({
        name: cellText(r["spelling"]),
        small: `${cellText(r["records"])} record(s) — ${cellText(r["heuristic"])}: ${cellText(r["basis"])}`
      }))
    const own = rows.find((r) => cellText(r["direction"]) === "the_name")
    return {
      shape: "tree",
      result: {
        root: hub,
        rootSmall: own === undefined ? "" : `${cellText(own["records"])} record(s) name it`,
        caption: "the spellings the resolution layer joins, each with its reason",
        children
      }
    }
  },
  N05: (rows) =>
    asRows(rows, ["Hub", "Refused", "Why"], (r) => [cellText(r["hub"]), cellText(r["value"]), cellText(r["reason"])]),
  Q01: (rows) =>
    asRows(rows, ["From", "Cited as", "Reaches"], (r) => [
      shortRecord(cellText(r["from_record"])),
      cellText(r["cited_as"]),
      shortRecord(cellText(r["to_record"]))
    ]),
  Q02: (rows) =>
    asRows(rows, ["One", "Two", "Three"], (r) => [
      shortRecord(cellText(r["one"])),
      shortRecord(cellText(r["two"])),
      shortRecord(cellText(r["three"]))
    ]),
  Q03: (rows, _record, ctx) => ({
    shape: "rows",
    result: {
      head: ["Record", "Field", "The note as written", "Belongs to"],
      rows: rows.map((r) => {
        const record = cellText(r["record"])
        const field = cellText(r["field"])
        const text = ctx.fieldTextOf(record, field) ?? ""
        const sentence = cutSentence(text, num(r["place_start"]), num(r["place_end"]))
        return [shortRecord(record), field, sentence, shortRecord(cellText(r["belongs_to"]))]
      })
    }
  }),
  N06: (rows) => ({
    shape: "pair",
    result: {
      pairs: rows.map((r) => ({
        left: cellText(r["cited_as"]),
        leftSmall: shortRecord(cellText(r["citing_record"])),
        join: "reaches",
        right: shortRecord(cellText(r["identifier"])),
        rightSmall: shortRecord(cellText(r["reaches"]))
      }))
    }
  }),
  Q05: (rows) => asRows(rows, ["Record", "Giver"], (r) => [shortRecord(cellText(r["record"])), cellText(r["giver"])]),
  Q12: (rows) => ({
    shape: "bars",
    result: { bars: rows.map((r) => ({ label: cellText(r["place"]), value: num(r["records"]) })) }
  }),
  Q19: (rows) =>
    asRows(rows, ["Asked", "Near spellings", "Joined by", "Identifiers", "Records in the prose"], (r) => [
      cellText(r["asked"]),
      cellText(r["near_spellings"]),
      cellText(r["joined_by"]),
      cellText(r["identifiers"]),
      cellText(r["prose_records"])
    ]),
  Q20: (rows, _record, ctx) => {
    const r = rows[0] ?? {}
    const record = cellText(r["record"])
    const field = cellText(r["field"])
    const text = ctx.fieldTextOf(record, field) ?? ""
    return {
      shape: "quote",
      result: {},
      quote: {
        text: cutSentence(text, num(r["place_start"]), num(r["place_end"])),
        record: shortRecord(record),
        field,
        place: cellText(r["place_as_written"])
      }
    }
  },
  Q13: (rows) =>
    asRows(rows, ["Place", "Record in the prose", "Dataset there", "Records there"], (r) => [
      cellText(r["place"]),
      shortRecord(cellText(r["record_in_prose"])),
      cellText(r["dataset_there"]),
      cellText(r["records_there"])
    ]),
  N07: (rows) => {
    const r = rows[0] ?? {}
    const steps: Array<{ name: string; small?: string; kind?: string }> = [
      { name: cellText(r["as_written"]), kind: "as written" },
      { name: cellText(r["gloss"]), kind: "gloss" },
      { name: cellText(r["folded"]), kind: "fold" }
    ]
    const ids = Array.isArray(r["identifiers"]) ? r["identifiers"] : []
    for (const id of ids) steps.push({ name: cellText(id), kind: "identifier" })
    return { shape: "chain", result: { steps } }
  },
  Q09: (rows) =>
    asRows(rows, ["Record", "Field", "As written"], (r) => [
      shortRecord(cellText(r["record"])),
      cellText(r["field"]),
      cellText(r["as_written"])
    ]),
  Q08: (rows) =>
    asRows(rows, ["Work", "Datasets", "Records"], (r) => [
      cellText(r["work"]),
      cellText(r["datasets"]),
      cellText(r["records"])
    ]),
  N08: (rows) =>
    asRows(rows, ["Dataset", "Title as written", "Records"], (r) => [
      cellText(r["dataset"]),
      cellText(r["as_written"]),
      cellText(r["records"])
    ]),
  Q06: (rows) =>
    asRows(rows, ["Party", "Role", "Records", "Years as the field prints them"], (r) => [
      cellText(r["party"]),
      cellText(r["role"]),
      cellText(r["records"]),
      cellText(r["years_in_the_field"])
    ]),
  Q11: (rows) =>
    asRows(rows, ["Record", "Field", "Person"], (r) => [
      shortRecord(cellText(r["record"])),
      cellText(r["field"]),
      cellText(r["person"])
    ]),
  Q18: (rows, _record, ctx) => ({
    shape: "dots",
    result: {
      hit: rows.length,
      of: ctx.blRecordCount,
      label: "records with no provenance at all, of the Library's records"
    }
  }),
  N09: (rows, record) => {
    const r = rows[0] ?? {}
    const rule = record.rule ?? ""
    const segment = (from: string, to?: string): string => {
      const at = rule.indexOf(from)
      if (at < 0) return from.replace(/:$/, "")
      const rest = rule.slice(at + from.length)
      const stop = to === undefined ? rest.length : rest.indexOf(to)
      return (stop < 0 ? rest : rest.slice(0, stop)).replace(/^[:\s]+|[\s.]+$/g, "")
    }
    return {
      shape: "metric",
      result: {},
      numbers: [
        { value: num(r["by_the_sentence"]), rule: segment("By the sentence:", "By a mention:") },
        { value: num(r["by_a_mention"]), rule: segment("By a mention:", "By a variant:") },
        { value: num(r["by_a_variant"]), rule: segment("By a variant:") }
      ]
    }
  },
  N17: (rows) =>
    asRows(rows, ["Record", "Title", "Scripts", "Described in"], (r) => [
      shortRecord(cellText(r["record"])),
      cellText(r["title"]),
      cellText(r["scripts"]),
      cellText(r["described_in"])
    ]),
  Q07: (rows) =>
    asRows(rows, ["Copyist", "Records", "Places", "Copied on"], (r) => [
      cellText(r["copyist"]),
      cellText(r["records"]),
      cellText(r["places"]),
      cellText(r["copied_on"])
    ]),
  Q15: (rows) =>
    asRows(rows, ["Record", "Copyist", "Copied on", "Copied at"], (r) => [
      shortRecord(cellText(r["record"])),
      cellText(r["copyist"]),
      cellText(r["copied_on"]),
      cellText(r["copied_at"])
    ]),
  Q16: (rows) =>
    asRows(rows, ["Copyist", "One manuscript", "Another"], (r) => [
      cellText(r["copyist"]),
      shortRecord(cellText(r["record_one"])),
      shortRecord(cellText(r["record_two"]))
    ]),
  Q17: (rows) =>
    asRows(rows, ["Record", "Copied on, Gregorian", "Copied on, native"], (r) => [
      shortRecord(cellText(r["record"])),
      cellText(r["copied_on_gregorian"]),
      cellText(r["copied_on_native"])
    ]),
  N10: (rows) => {
    const r = rows[0] ?? {}
    const inner = Array.isArray(r["resolves_in"]) ? r["resolves_in"] : []
    return {
      shape: "tree",
      result: {
        root: cellText(r["spelling"]),
        rootSmall: `${cellText(r["records"])} record(s)`,
        caption: "the catalogue's spellings, as the columns hold them",
        children: inner.map((s) => ({ name: cellText(s) }))
      }
    }
  },
  N11: (rows, _record, ctx) => {
    const r = rows[0] ?? {}
    const record = cellText(r["record"])
    const fromStore = cellText(r["colophon_as_written"])
    const fromTable = ctx.fieldTextOf(record, "colophon")
    const verbatim = fromTable !== undefined && fromTable.includes(fromStore)
    return {
      shape: "quote",
      result: {},
      quote: {
        text: verbatim ? fromTable : fromStore,
        record: shortRecord(record),
        field: verbatim ? "colophon" : "colophon_as_written",
        place: "the colophon, as the dataset transcribes it"
      }
    }
  },
  N12: (rows) =>
    asRows(rows, ["Used as", "Names", "Examples"], (r) => [
      cellText(r["used_as"]),
      cellText(r["names"]),
      cellText(r["examples"])
    ]),
  N13: (rows) => ({
    shape: "pair",
    result: {
      pairs: rows.map((r) => ({
        left: shortRecord(cellText(r["record_one"])),
        leftSmall: cellText(r["dataset_one"]),
        join: cellText(r["identifier"]),
        right: shortRecord(cellText(r["record_two"])),
        rightSmall: cellText(r["dataset_two"])
      }))
    }
  }),
  N14: (rows) => ({
    shape: "bars",
    result: {
      bars: rows.map((r) => ({
        label:
          cellText(r["country"]) === ""
            ? cellText(r["dataset"])
            : `${cellText(r["dataset"])} · ${cellText(r["country"])}`,
        value: num(r["records"])
      }))
    }
  }),
  N15: (rows) =>
    asRows(rows, ["Record", "Field", "As written", "Read as"], (r) => [
      shortRecord(cellText(r["record"])),
      cellText(r["field"]),
      cellText(r["as_written"]),
      cellText(r["read_as"])
    ]),
  N16: (rows) => ({
    shape: "rows",
    result: {
      head: ["Record", "Copied on", "Located in", "Subjects", "Epic titles", "Law-book titles"],
      rows: rows.map((r) => [
        shortRecord(cellText(r["record"])),
        cellText(r["copied_on"]),
        cellText(r["located_in"]),
        cellText(r["subjects"]),
        cellText(r["epic_titles"]),
        cellText(r["law_book_titles"])
      ])
    },
    numbers: [
      {
        value: rows.reduce((n, r) => n + num(r["epic_titles"]), 0),
        rule: "records whose title or subject holds the epic, by the fold"
      },
      {
        value: rows.reduce((n, r) => n + num(r["law_book_titles"]), 0),
        rule: "records whose title or subject holds the law book, by the fold"
      }
    ]
  }),
  Q21: (rows) =>
    asRows(rows, ["Cited shelfmark", "Citations", "Cited by"], (r) => [
      cellText(r["cited_shelfmark"]),
      cellText(r["citations"]),
      cellText(r["cited_by"])
    ]),
  Q22: (rows) =>
    asRows(rows, ["String as written", "Kind", "Forms in the notation", "Cited by"], (r) => [
      cellText(r["string_as_written"]),
      cellText(r["kind"]),
      cellText(r["forms_in_the_notation"]),
      cellText(r["cited_by"])
    ]),
  Q23: (rows) =>
    asRows(rows, ["Record", "Field", "As written"], (r) => [
      shortRecord(cellText(r["record"])),
      cellText(r["field"]),
      cellText(r["as_written"])
    ])
}

/** The label a panel's tab carries, from the file name's own words. */
const labelOf = (file: string): string => {
  const slug = file.replace(/\.cypher$/, "").replace(/^[QN]\d+-/, "")
  const words = slug.split("-").join(" ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** The source line, derived: the anchor's dataset when the query names
 *  one, otherwise the datasets the answer's rows came from. */
const deriveSource = (
  record: QueryRecord,
  rows: ReadonlyArray<BakeRow>,
  displayOf: (dataset: string) => string
): string => {
  if (record.source === "resolution-report") {
    return "The resolution layer's report · data/resolution/report.json"
  }
  const anchor = record.params["record"]
  if (anchor !== undefined) {
    const at = anchor.indexOf(":")
    const dataset = at < 0 ? "" : anchor.slice(0, at)
    const key = at < 0 ? anchor : anchor.slice(at + 1)
    return `${displayOf(dataset) || "The store"} · ${key}`
  }
  const hub = record.params["name"] ?? record.params["hub"]
  if (hub !== undefined) return `The store · the string “${hub}”`
  const datasets = [...new Set(rows.map((r) => cellText(r["dataset"])).filter((d) => d.length > 0))]
  if (datasets.length > 0) {
    return `The store · ${datasets.map((d) => displayOf(d) || d).join(", ")}`
  }
  return "The store"
}

/** The declared model's vocabulary, read once. */
const bakeVocabulary = Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* KolofonPaths
  const bytes = yield* fs.readFile(paths.ontology)
  const { parsed, failures } = parseOntology(new TextDecoder().decode(bytes))
  if (parsed === undefined || failures.length > 0) {
    return yield* new RelateError({ message: `article: ontology.yaml refused` })
  }
  const labels = new Set<string>()
  const types = new Set<string>()
  const propertyKeys = new Set<string>()
  for (const n of Object.values(parsed.doc.nodes)) {
    labels.add(n.label)
    for (const k of Object.keys(n.properties)) propertyKeys.add(k)
  }
  for (const r of Object.values(parsed.doc.relationships)) {
    types.add(r.type)
    for (const k of Object.keys(r.properties)) propertyKeys.add(k)
  }
  return { labels, types, propertyKeys }
})

// --- the command --------------------------------------------------------------

export const articleBuild = Command.make("build", {}, () =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const path = yield* Path.Path

    // D3: the bake reads a store it built itself — a snapshot copied
    // once, so no other process's half-written file can be read.
    const articleDir = `${paths.root}/article`
    const snapshotDir = `${articleDir}/node_modules/.bake`
    const snapshot = `${snapshotDir}/store.rl`
    yield* fs.makeDirectory(snapshotDir, { recursive: true })
    yield* fs.copyFile(paths.store, snapshot)

    // the store the build wrote, by its own digest
    const d = yield* digestOf(relate, snapshot)
    const digest = d.hash
    const rowCount = d.count
    const manifestBytes = yield* fs.readFile(`${paths.data}/store-manifest.json`)
    const manifestJson = parseJson(new TextDecoder().decode(manifestBytes))
    const recorded = manifestJson !== null && typeof manifestJson === "object" && !Array.isArray(manifestJson)
      ? (manifestJson as Record<string, Json>)["digest"]
      : undefined
    if (recorded !== digest) {
      return yield* new RelateError({
        message: `article: the snapshot's digest ${digest} is not the one the build recorded (${String(recorded)})`
      })
    }

    // the acts, the book, the vocabulary
    const actsText = yield* fs.readFileString(`${paths.analysis}/acts.yaml`)
    const parsedActs = parseActsDoc(actsText)
    if (parsedActs.doc === undefined || parsedActs.failures.length > 0) {
      for (const f of parsedActs.failures) yield* Console.error(`FAIL: ${f}`)
      return yield* new RelateError({
        message: `article: acts.yaml refused: ${parsedActs.failures.length} failures`
      })
    }
    const actsDoc: ActsDoc = parsedActs.doc
    const vocab = yield* bakeVocabulary
    const book = new Map<string, { record: QueryRecord; file: string }>()
    const queryNames = (yield* fs.readDirectory(paths.queries))
      .filter((n) => /^[QN]\d{2}-[a-z0-9-]+\.cypher$/i.test(n))
      .sort(cmpStr)
    for (const n of queryNames) {
      const text = yield* fs.readFileString(path.join(paths.queries, n))
      const { record } = parseQueryRecord(n, text)
      if (record !== undefined) book.set(record.id, { record, file: n })
    }

    // the tables the sentence cuts and the quote checks read
    const readTable = (name: string) =>
      Effect.gen(function*() {
        const bytes = yield* fs.readFile(`${paths.normalized}/${name}.csv`)
        return parseCsvRows(new TextDecoder().decode(bytes))
      })
    const blRecord = yield* readTable("bl_record")
    const dreamseaDetail = yield* readTable("dreamsea_detail")
    const blByRef = new Map(blRecord.map((r) => [(r["reference"] ?? "").trim(), r]))
    const dsByMsid = new Map(dreamseaDetail.map((r) => [(r["msid"] ?? "").trim(), r]))
    const fieldTextOf = (record: string, field: string): string | undefined => {
      const sep = record.indexOf(":")
      if (sep < 0) return undefined
      const dataset = record.slice(0, sep)
      const key = record.slice(sep + 1)
      const row = dataset === "british-library"
        ? blByRef.get(key)
        : dataset === "dreamsea" ? dsByMsid.get(key) : undefined
      return row === undefined ? undefined : (row[field] ?? "")
    }
    const blRecordCount = blRecord.length - 1
    const displayOf = (dataset: string): string =>
      DATASETS.find((x) => x.name === dataset)?.display ?? ""
    const ctx = { fieldTextOf, blRecordCount }

    // one baked query per ask, run against the snapshot
    const bakedBook = new Map<string, Json>()
    const bakeQuery = (id: string, actNo: number) =>
      Effect.gen(function*() {
        const entry = book.get(id)
        if (entry === undefined) {
          return yield* new RelateError({
            message: `article: the book holds no query ${id} (act ${actNo} asks it)`
          })
        }
        const record = entry.record
        // the statement, exactly as the article's lint compares it:
        // the file's text with its // header lines stripped and trimmed
        const statement = (yield* fs.readFileString(path.join(paths.queries, entry.file)))
          .split(/\r?\n/)
          .filter((l) => !l.trim().startsWith("//"))
          .join("\n")
          .trim()
        const modelFindings = modelLintFindings(record.statement, record.params, vocab)
        if (modelFindings.length > 0) {
          return yield* new RelateError({
            message: `article: ${id} refused by the model — ${modelFindings.join("; ")}`
          })
        }
        // a query whose source is the resolution report reads that file:
        // the refused leads of its hub, as the report carries them
        if (record.source === "resolution-report") {
          const report = parseJson(
            new TextDecoder().decode(yield* fs.readFile(`${paths.data}/resolution/report.json`))
          )
          const heuristics = report !== null && typeof report === "object" && !Array.isArray(report)
            ? (report as Record<string, Json>)["heuristics"]
            : undefined
          const near = heuristics !== null && typeof heuristics === "object" && !Array.isArray(heuristics)
            ? (heuristics as Record<string, Json>)["near_name"]
            : undefined
          const rawRefused = near !== null && typeof near === "object" && !Array.isArray(near)
            ? (near as Record<string, Json>)["refused"]
            : undefined
          const refused: Array<BakeRow> = []
          if (Array.isArray(rawRefused)) {
            for (const e of rawRefused) {
              if (e === null || typeof e !== "object" || Array.isArray(e)) continue
              const o = e as Record<string, Json>
              const hub = typeof o["hub"] === "string" ? o["hub"] : ""
              if (record.params["hub"] !== undefined && hub !== record.params["hub"]) continue
              refused.push({ hub, value: o["value"] ?? null, reason: o["reason"] ?? null })
            }
          }
          const mapper = MAPPERS[id]
          if (mapper === undefined) {
            return yield* new RelateError({ message: `article: no mapper carries ${id}` })
          }
          const mapped = mapper(refused, record, ctx)
          const source = deriveSource(record, refused, displayOf)
          const out: Record<string, Json> = {
            id,
            label: labelOf(entry.file),
            question: record.question,
            statement,
            params: record.params,
            rows: refused.length,
            shape: mapped.shape,
            result: mapped.result,
            note: NOTES[id] ?? "",
            source
          }
          if (mapped.numbers !== undefined) out["numbers"] = mapped.numbers as unknown as Json
          if (mapped.quote !== undefined) out["quote"] = mapped.quote as unknown as Json
          if (refused.length === 0) out["empty"] = record.reason ?? EMPTY_REASON
          bakedBook.set(id, out)
          yield* Console.log(`article: ${id} ${refused.length} row(s), ${mapped.shape} (resolution report)`)
          return out
        }
        const plan = yield* relate.explainEnvelope(snapshot, record.statement)
        const findings = unrecognizedFindings(findingsJson(plan))
        if (findings.length > 0) {
          return yield* new RelateError({
            message: `article: ${id} refused by the engine — ${findings.map((f) => f.title).join("; ")}`
          })
        }
        const env = yield* relate.queryEnvelope(snapshot, record.statement)
        const mapper = MAPPERS[id]
        if (mapper === undefined) {
          return yield* new RelateError({ message: `article: no mapper carries ${id}` })
        }
        const mapped = mapper(env.rows, record, ctx)
        const source = deriveSource(record, env.rows, displayOf)
        if (source.length === 0) {
          return yield* new RelateError({ message: `article: ${id} derives no source line` })
        }
        // the bake's own check: a source line's record count must equal
        // the query's row count
        const counted = source.match(/·\s*(\d+)\s+records?\.?$/)
        if (counted !== null && Number(counted[1]) !== env.rows.length) {
          return yield* new RelateError({
            message: `article: ${id}'s source states ${counted[1]} records against ${env.rows.length} rows`
          })
        }
        // the bake's own check: a quoted field name is a field of the
        // dataset the record belongs to, or a declared property key.
        // The quote names the record as the panel prints it, so the
        // dataset is resolved by membership in its table.
        const quote = mapped.quote
        if (quote !== undefined) {
          let holds = false
          const blRow = blByRef.get(quote.record)
          const dsRow = dsByMsid.get(quote.record)
          if (blRow !== undefined) holds = blRow[quote.field] !== undefined
          else if (dsRow !== undefined) holds = dsRow[quote.field] !== undefined
          else holds = vocab.propertyKeys.has(quote.field)
          if (!holds) {
            return yield* new RelateError({
              message: `article: ${id}'s quotation cites field "${quote.field}", which ${quote.record} does not carry`
            })
          }
        }
        const out: Record<string, Json> = {
          id: entry.file.replace(/\.cypher$/, ""),
          label: labelOf(entry.file),
          question: record.question,
          statement,
          params: record.params,
          rows: env.rows.length,
          shape: mapped.shape,
          result: mapped.result,
          note: NOTES[id] ?? "",
          source
        }
        if (mapped.numbers !== undefined) out["numbers"] = mapped.numbers as unknown as Json
        if (mapped.quote !== undefined) out["quote"] = mapped.quote as unknown as Json
        if (env.rows.length === 0) out["empty"] = record.reason ?? EMPTY_REASON
        bakedBook.set(id, out)
        yield* Console.log(`article: ${id} ${env.rows.length} row(s), ${mapped.shape}`)
        return out
      })

    // the acts, in the order the acts file rules
    const proseByAct = new Map<string, { movement: string; title: string; paragraphs: Array<string> }>()
    const proseDir = `${articleDir}/content/prose`
    const proseNames = (yield* fs.readDirectory(proseDir))
      .filter((f) => /^act-\d+\.md$/.test(f))
      .sort(cmpStr)
    for (const n of proseNames) {
      const doc = parseArticleDoc(yield* fs.readFileString(path.join(proseDir, n)))
      const id = doc.fields.get("id")
      if (id === undefined) {
        return yield* new RelateError({ message: `article: ${n} carries no id in its front matter` })
      }
      proseByAct.set(id, {
        movement: doc.fields.get("movement") ?? "",
        title: doc.fields.get("title") ?? "",
        paragraphs: doc.paragraphs
      })
    }

    const bakedActs: Array<Json> = []
    for (const mv of actsDoc.movements) {
      const movement = `${mv.id}. ${mv.title}`
      for (const a of mv.acts) {
        const actId = `act-${a.act}`
        const prose = proseByAct.get(actId)
        if (prose === undefined) {
          return yield* new RelateError({ message: `article: no prose file carries ${actId}` })
        }
        const queries: Array<Json> = []
        for (const id of a.queries) queries.push(yield* bakeQuery(id, a.act))
        const withRows = queries.find(
          (q) => typeof q === "object" && q !== null && !Array.isArray(q) && (q as Record<string, Json>)["rows"] !== 0
        )
        const first = queries[0]
        const target = withRows !== undefined
          ? (withRows as Record<string, Json>)["id"]
          : typeof first === "object" && first !== null ? (first as Record<string, Json>)["id"] : ""
        bakedActs.push({
          id: actId,
          movement,
          title: prose.title,
          prose: prose.paragraphs,
          queries,
          thread: { pin: PINS[a.act] ?? "", target }
        } as unknown as Json)
      }
    }

    // the cover, the about, the object, the footer and the afterword
    const readDoc = (name: string) =>
      Effect.gen(function*() {
        const p = path.join(proseDir, name)
        if (!(yield* fs.exists(p))) {
          return yield* new RelateError({ message: `article: content/prose/${name} is missing` })
        }
        return parseArticleDoc(yield* fs.readFileString(p))
      })
    const cover = yield* readDoc("cover.md")
    const about = yield* readDoc("about.md")
    const objectDoc = yield* readDoc("object.md")
    const footer = yield* readDoc("footer.md")
    const afterword = yield* readDoc("afterword.md")
    const footerSlots = new Map<string, string>()
    for (const p of footer.paragraphs) {
      const at = p.indexOf(":")
      if (at > 0 && /^[a-z-]+$/.test(p.slice(0, at))) footerSlots.set(p.slice(0, at), p.slice(at + 1).trim())
    }
    const prose: Json = {
      cover: {
        title: cover.fields.get("title") ?? "",
        deck: cover.fields.get("deck") ?? ""
      },
      about: about.paragraphs,
      object: objectDoc.paragraphs,
      footer: {
        data: footerSlots.get("data") ?? "",
        scholarship: footerSlots.get("scholarship") ?? "",
        draft: footerSlots.get("draft") ?? ""
      },
      afterword: {
        movement: afterword.fields.get("movement") ?? "",
        title: afterword.fields.get("title") ?? "",
        paragraphs: afterword.paragraphs
      }
    } as unknown as Json

    // the plate's proportions, from the record's own fields
    const plateEnv = yield* relate.queryEnvelope(
      snapshot,
      "MATCH (r:Record {name: 'british-library:Add MS 12277'}) " +
        "RETURN r.extent AS extent, r.physical_characteristics AS phys LIMIT 1"
    )
    const plateRow = plateEnv.rows[0]
    const phys = typeof plateRow?.["phys"] === "string" ? plateRow["phys"] : ""
    const extent = typeof plateRow?.["extent"] === "string" ? plateRow["extent"] : ""
    const wordNumbers: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5 }
    const matchNum = (text: string, re: RegExp): number | undefined => {
      const m = re.exec(text)
      if (m === null) return undefined
      const raw = m[1] ?? m[2]
      if (raw === undefined) return undefined
      const n = wordNumbers[raw] !== undefined ? wordNumbers[raw] : Number(raw)
      return Number.isFinite(n) && n > 0 ? n : undefined
    }
    const leaves = matchNum(phys, /(\d+)\s+ff\b/) ?? matchNum(extent, /(\d+)\s+folios/)
    const mm = /Dimensions:\s*(\d+)\s*x\s*(\d+)\s*mm/.exec(phys)
    const linesPerLeaf = matchNum(phys, /(\d+)\s+lines of text per page/)
    const holes = matchNum(phys, /(one|two|three|four|five|\d+)\s+holes/)
    const plate: Json | null =
      leaves !== undefined && mm !== null && linesPerLeaf !== undefined && holes !== undefined
        ? ({
            record: "Add MS 12277",
            source: "physical_characteristics",
            leaves,
            leafMm: [Number(mm[1]), Number(mm[2])],
            linesPerLeaf,
            holes
          } as unknown as Json)
        : null
    if (plate === null) {
      yield* Console.log(
        "article: the row's proportions did not parse; the page falls back to the designer's constants"
      )
    }

    // the attribution, from MANIFEST.json's tables
    const manifestParsed = parseManifest(
      new TextDecoder().decode(yield* fs.readFile(`${paths.normalized}/MANIFEST.json`))
    )
    if (manifestParsed.manifest === undefined || manifestParsed.failures.length > 0) {
      return yield* new RelateError({ message: `article: MANIFEST.json refused` })
    }
    const licences = new Map<string, string>()
    for (const t of manifestParsed.manifest.tables) {
      const name = datasetOfTable(t.table)
      if (name === undefined) continue
      const seen = licences.get(name)
      if (seen !== undefined && seen !== t.licence) {
        return yield* new RelateError({
          message: `article: ${name}'s tables disagree about the licence (${seen} vs ${t.licence})`
        })
      }
      licences.set(name, t.licence)
    }
    const attribution: Array<Json> = []
    for (const d of DATASETS) {
      const licence = licences.get(d.name)
      if (licence === undefined) {
        return yield* new RelateError({
          message: `article: MANIFEST.json carries no licence for ${d.name}`
        })
      }
      attribution.push({ dataset: d.display, licence })
    }

    // the reveal's paths: five walks the store holds, built from the
    // store's own edges
    const identifierOf = (record: string) =>
      Effect.map(
        relate.queryEnvelope(
          snapshot,
          withParams("MATCH (r:Record {name: $rn})-[:IDENTIFIED_BY]->(i:Name) RETURN i.name AS name LIMIT 1", { rn: record })
        ),
        (env) => {
          const v = env.rows[0]?.["name"]
          return typeof v === "string" ? v : undefined
        }
      )
    const titledOf = (record: string) =>
      Effect.map(
        relate.queryEnvelope(
          snapshot,
          withParams("MATCH (r:Record {name: $rn})-[:TITLED]->(t:Name) RETURN t.name AS title LIMIT 1", { rn: record })
        ),
        (env) => {
          const v = env.rows[0]?.["title"]
          return typeof v === "string" ? v : undefined
        }
      )
    const walkRecord = (record: string, withTitle: boolean) =>
      Effect.gen(function*() {
        const env = yield* relate.queryEnvelope(
          snapshot,
          withParams(
            "MATCH (r:Record {name: $rn})-[:READ_FROM]->(t:Table)-[:TABLE_OF]->(d:Dataset) " +
              "RETURN d.name AS dataset, t.name AS table LIMIT 1",
            { rn: record }
          )
        )
        const dataset = cellText(env.rows[0]?.["dataset"] ?? null)
        const table = cellText(env.rows[0]?.["table"] ?? null)
        const idName = yield* identifierOf(record)
        const steps: Array<string> = []
        if (dataset.length > 0) steps.push(`Dataset · ${dataset}`)
        if (table.length > 0) steps.push(`Table · ${table}`)
        if (idName !== undefined) steps.push(`Record · ${idName}`)
        if (withTitle) {
          const title = yield* titledOf(record)
          if (title !== undefined) steps.push("TITLED", `Name · ${title}`)
        }
        return steps
      })

    const revealPaths: Array<Json> = []
    const anchorRecord = (id: string): string | undefined => book.get(id)?.record.params["record"]
    const n01Anchor = anchorRecord("N01")
    if (n01Anchor !== undefined) {
      revealPaths.push({
        id: "N01-the-record-whole",
        note: "one record, whole",
        path: yield* walkRecord(n01Anchor, true)
      } as unknown as Json)
    }
    const q14Anchor = anchorRecord("Q14")
    if (q14Anchor !== undefined) {
      const idName = yield* identifierOf(q14Anchor)
      const title = yield* titledOf(q14Anchor)
      if (idName !== undefined && title !== undefined) {
        revealPaths.push({
          id: "Q14-contains",
          note: "what the book holds",
          path: [`Record · ${idName}`, "TITLED", `Name · ${title}`]
        } as unknown as Json)
      }
    }
    const n02Baked = bakedBook.get("N02")
    const n02Rows = n02Baked !== null && typeof n02Baked === "object" && !Array.isArray(n02Baked)
      ? (n02Baked as Record<string, Json>)["result"]
      : undefined
    const n02ResultRows = n02Rows !== null && typeof n02Rows === "object" && !Array.isArray(n02Rows)
      ? (n02Rows as Record<string, Json>)["rows"]
      : undefined
    if (n01Anchor !== undefined && Array.isArray(n02ResultRows)) {
      for (const row of n02ResultRows) {
        if (!Array.isArray(row)) continue
        const dataset = cellText(row[0])
        const short = cellText(row[1])
        const other = `${dataset}:${short}`
        if (other === n01Anchor) continue
        const idName = yield* identifierOf(other)
        const anchorTitle = yield* titledOf(n01Anchor)
        const otherTitle = yield* titledOf(other)
        if (idName !== undefined && anchorTitle !== undefined && otherTitle !== undefined) {
          revealPaths.push({
            id: "N02-the-title-elsewhere",
            note: "the exact string's reach",
            path: [`Name · ${anchorTitle}`, "TITLED", `Record · ${idName}`, "TITLED", `Name · ${otherTitle}`]
          } as unknown as Json)
          break
        }
      }
    }
    const n13Baked = bakedBook.get("N13")
    const n13Pairs = n13Baked !== null && typeof n13Baked === "object" && !Array.isArray(n13Baked)
      ? (n13Baked as Record<string, Json>)["result"]
      : undefined
    const n13First = n13Pairs !== null && typeof n13Pairs === "object" && !Array.isArray(n13Pairs)
      ? ((n13Pairs as Record<string, Json>)["pairs"] as Array<Json> | undefined)?.[0]
      : undefined
    if (n13First !== null && typeof n13First === "object" && !Array.isArray(n13First)) {
      const p = n13First as Record<string, Json>
      /* the pair names the records as the panel prints them; the
         dataset rides the small print */
      const left = `${cellText(p["leftSmall"] ?? null)}:${cellText(p["left"] ?? null)}`
      const right = `${cellText(p["rightSmall"] ?? null)}:${cellText(p["right"] ?? null)}`
      const identifier = cellText(p["join"] ?? null)
      const one = yield* identifierOf(left)
      const two = yield* identifierOf(right)
      const steps: Array<string> = []
      if (one !== undefined) steps.push(`Record · ${one}`)
      if (identifier.length > 0) steps.push("IDENTIFIED_BY", `Name · ${identifier}`)
      if (two !== undefined) steps.push("IDENTIFIED_BY", `Record · ${two}`)
      if (steps.length >= 3) {
        revealPaths.push({
          id: "N13-a-record-that-is-two-records",
          note: "one identifier, two datasets",
          path: steps
        } as unknown as Json)
      }
    }
    const q10Baked = bakedBook.get("Q10")
    const q10Rows = q10Baked !== null && typeof q10Baked === "object" && !Array.isArray(q10Baked)
      ? (q10Baked as Record<string, Json>)["result"]
      : undefined
    const q10FirstRow = q10Rows !== null && typeof q10Rows === "object" && !Array.isArray(q10Rows)
      ? ((q10Rows as Record<string, Json>)["rows"] as Array<Json> | undefined)?.[0]
      : undefined
    if (Array.isArray(q10FirstRow) && q10FirstRow.length >= 2) {
      const dataset = cellText(q10FirstRow[1] ?? null)
      const short = cellText(q10FirstRow[0] ?? null)
      const record = `${dataset}:${short}`
      revealPaths.push({
        id: "Q10-the-mention",
        note: "where a mention lives",
        path: yield* walkRecord(record, false)
      } as unknown as Json)
    }

    // the reveal's transcript: every question in the order it was asked
    const answerOf = (q: Record<string, Json>): string => {
      const shape = q["shape"]
      const rows = q["rows"]
      const n = typeof rows === "number" ? rows : 0
      switch (shape) {
        case "metric": {
          const numbers = q["numbers"]
          const first = Array.isArray(numbers) ? numbers[0] : undefined
          if (first !== null && typeof first === "object" && !Array.isArray(first)) {
            const o = first as Record<string, Json>
            return `${cellText(o["value"] ?? null)} — ${cellText(o["rule"] ?? null)}`
          }
          return "a count with its rule"
        }
        case "quote":
          return "the quotation, whole"
        case "bars":
          return `${n} count(s), side by side`
        case "dots": {
          const result = q["result"]
          const hit = result !== null && typeof result === "object" && !Array.isArray(result)
            ? (result as Record<string, Json>)["hit"]
            : undefined
          const of = result !== null && typeof result === "object" && !Array.isArray(result)
            ? (result as Record<string, Json>)["of"]
            : undefined
          return `${cellText(hit ?? null)} of ${cellText(of ?? null)}`
        }
        case "pair":
          return `${n} pair(s)`
        case "tree":
          return "the spellings, with their reasons"
        case "chain":
          return "the chain, word to identifier"
        default:
          return `${n} row(s)`
      }
    }
    const questions: Array<Json> = []
    for (const baked of bakedActs) {
      const act = baked as Record<string, Json>
      const actId = cellText(act["id"] ?? null)
      const queries = Array.isArray(act["queries"]) ? act["queries"] : []
      for (const q of queries) {
        if (q === null || typeof q !== "object" || Array.isArray(q)) continue
        const o = q as Record<string, Json>
        questions.push({
          act: actId,
          id: cellText(o["id"] ?? null),
          question: cellText(o["question"] ?? null),
          answer: answerOf(o)
        })
      }
    }

    const file: Json = {
      fixture: false,
      digest,
      attribution,
      plate,
      prose,
      acts: bakedActs,
      reveal: { questions, paths: revealPaths }
    }
    const out = `${articleDir}/data/acts.json`
    yield* fs.writeFileString(out, sortedJson(file) + "\n")
    // the snapshot file goes; the .bake directory itself may hold
    // other tools' caches and stays
    yield* fs.remove(snapshot)
    yield* Console.log(`article: snapshot removed (${snapshot})`)
    const askCount = bakedActs.reduce<number>((n, a) => {
      const act = a as Record<string, Json>
      return n + (Array.isArray(act["queries"]) ? act["queries"].length : 0)
    }, 0)
    yield* Console.log(
      `article: wrote ${out} — ${bakedActs.length} acts, ${askCount} asks, ` +
        `digest ${digest.slice(0, 16)}… over ${rowCount} rows, from ${snapshotDir.replace(paths.root + "/", "")}`
    )
  })
).pipe(Command.withDescription(
  "Bake article/data/acts.json from the store, the acts and the query book"
))

export const article = Command.make("article").pipe(
  Command.withDescription("The article's data: the bake that writes acts.json"),
  Command.withSubcommands([articleBuild])
)
