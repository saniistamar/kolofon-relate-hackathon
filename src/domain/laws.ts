/**
 * The twelve laws of the store (kolofon/004 D9), as pure functions.
 *
 * Each law is one function: it takes the rows, counts and texts the
 * check command gathers from the store and the data files, and
 * returns the findings — the ways the law is broken, with a count and
 * an example each, capped so a broken store prints a page and not a
 * book. The check command prints one line per law and exits 0 when
 * every function comes back empty. The suite feeds each function a
 * fixture that breaks its law and expects the finding (the negative
 * tests of step 1.7: a law with no negative test is not done).
 *
 * Two sit above the twelve, because no program can check them:
 * identity is the literal, and a read adds no fact the record does
 * not carry. The lint for the heuristics (`heuristicLintFindings`)
 * stands beside the second: the code of a heuristic holds no string
 * of the store outside the notation a dataset declares.
 */
import { cmpStr, type Json } from "./json.ts"
import type { OntologyDoc } from "./ontology.ts"
import { nodeRowProblems, ontologyDiffs, relRowProblems } from "./ontology.ts"
import { modelPage } from "./model-page.ts"
import { datasetOfRecord } from "./resolution/graph.ts"

/** One node of the store, as the digest's own rows carry it. */
export interface StoreNode {
  readonly label: string
  readonly name: string
  readonly props: { readonly [k: string]: Json }
}

/** One relation of the store, as the digest's own rows carry it. */
export interface StoreRel {
  readonly fromLabel: string
  readonly from: string
  readonly type: string
  readonly toLabel: string
  readonly to: string
  readonly props: { readonly [k: string]: Json }
}

const CAP = 10

const cap = (found: Array<string>): Array<string> =>
  found.length <= CAP ? found : [...found.slice(0, CAP), `...and ${found.length - CAP} more`]

/** Counts the repeats of one kind of violation, keeping one example. */
class Tally {
  private readonly map = new Map<string, { count: number; sample: string }>()

  add(kind: string, sample: string): void {
    const held = this.map.get(kind)
    if (held === undefined) this.map.set(kind, { count: 1, sample })
    else held.count += 1
  }

  lines(): Array<string> {
    const out: Array<string> = []
    for (const [kind, { count, sample }] of this.map) {
      out.push(`${count} — ${kind}; e.g. ${sample}`)
    }
    return out.sort(cmpStr)
  }
}

const isStr = (v: Json | undefined): v is string => typeof v === "string"

const short = (s: string): string => {
  const one = s.replace(/\s+/g, " ").trim()
  return JSON.stringify(one.length > 48 ? `${one.slice(0, 45)}...` : one)
}

// --- law 1: every statement traces to the dataset ---------------------------

/**
 * A Record or Page reaches its Table, and a Table its Dataset. Every
 * relation of layer 1 carries `origin` and `field`. A Mention has its
 * Record, `field`, `start` and `end`. An interpretation names its
 * source and its confidence. A lead names its heuristic and its
 * basis. `layer1Types` and `leadTypes` come from the declared model:
 * the relations that declare `origin`+`field`, and those that declare
 * `heuristic`.
 */
export const traceFindings = (
  nodes: ReadonlyArray<StoreNode>,
  rels: ReadonlyArray<StoreRel>,
  layer1Types: ReadonlySet<string>,
  leadTypes: ReadonlySet<string>
): Array<string> => {
  const tally = new Tally()
  const datasets = new Set<string>()
  const tables = new Set<string>()
  const records = new Set<string>()
  const pages = new Set<string>()
  const mentions = new Set<string>()
  for (const n of nodes) {
    if (n.label === "Dataset") datasets.add(n.name)
    else if (n.label === "Table") tables.add(n.name)
    else if (n.label === "Record") records.add(n.name)
    else if (n.label === "Page") pages.add(n.name)
    else if (n.label === "Mention") mentions.add(n.name)
  }

  const tablesJoined = new Set<string>()
  const readFrom = new Set<string>()
  const mentionRecord = new Map<string, string>()
  for (const r of rels) {
    if (r.type === "TABLE_OF" && r.fromLabel === "Table" && datasets.has(r.to)) {
      tablesJoined.add(r.from)
    } else if (r.type === "READ_FROM") {
      readFrom.add(r.from)
    } else if (r.type === "MENTIONS" && r.fromLabel === "Record" && r.toLabel === "Mention") {
      mentionRecord.set(r.to, r.from)
    }
    if (layer1Types.has(r.type)) {
      if (!isStr(r.props["origin"]) || r.props["origin"] === "") {
        tally.add("a layer-1 relation carries no origin", `${r.type} ${r.from} -> ${r.to}`)
      }
      if (!isStr(r.props["field"]) || r.props["field"] === "") {
        tally.add("a layer-1 relation carries no field", `${r.type} ${r.from} -> ${r.to}`)
      }
    }
    if (r.type === "INTERPRETED_AS") {
      if (!isStr(r.props["source"]) || r.props["source"] === "") {
        tally.add("an interpretation names no source", `${r.from} -> ${r.to}`)
      }
      if (typeof r.props["confidence"] !== "number") {
        tally.add("an interpretation carries no confidence", `${r.from} -> ${r.to}`)
      }
    }
    if (leadTypes.has(r.type)) {
      if (!isStr(r.props["heuristic"]) || r.props["heuristic"] === "") {
        tally.add("a lead names no heuristic", `${r.type} ${r.from} -> ${r.to}`)
      }
      if (!isStr(r.props["basis"]) || r.props["basis"] === "") {
        tally.add("a lead carries no basis", `${r.type} ${r.from} -> ${r.to}`)
      }
    }
  }

  for (const t of tables) {
    if (!tablesJoined.has(t)) tally.add("a Table reaches no Dataset", t)
  }
  for (const r of records) {
    if (!readFrom.has(r)) tally.add("a Record reaches no Table", r)
  }
  for (const p of pages) {
    if (!readFrom.has(p)) tally.add("a Page reaches no Table", p)
  }
  for (const n of nodes) {
    if (n.label !== "Mention") continue
    if (!mentionRecord.has(n.name)) {
      tally.add("a Mention has no Record", n.name)
      continue
    }
    if (!isStr(n.props["field"]) || n.props["field"] === "") {
      tally.add("a Mention carries no field", n.name)
    }
    if (typeof n.props["start"] !== "number") {
      tally.add("a Mention carries no start", n.name)
    }
    if (typeof n.props["end"] !== "number") {
      tally.add("a Mention carries no end", n.name)
    }
  }
  return cap(tally.lines())
}

// --- law 2: a mention's place holds its string -------------------------------

/**
 * The text of the field, from `start` to `end`, is the string of the
 * Name. `fieldTextOf` answers the field's text for one Record and one
 * field; the check builds it from the tables, the suite from a stub.
 */
export interface PlaceMention {
  readonly record: string
  readonly field: string
  readonly start: number
  readonly end: number
  readonly string: string
}

export const mentionPlaceFindings = (
  mentions: ReadonlyArray<PlaceMention>,
  fieldTextOf: (record: string, field: string) => string | undefined
): Array<string> => {
  const tally = new Tally()
  for (const m of mentions) {
    const where = `${m.record}/${m.field}@${m.start}..${m.end}`
    const text = fieldTextOf(m.record, m.field)
    if (text === undefined) {
      tally.add("no field text stands behind the mention", where)
      continue
    }
    if (
      !Number.isInteger(m.start) || !Number.isInteger(m.end) ||
      m.start < 0 || m.start > m.end || m.end > text.length
    ) {
      tally.add(`the place is outside the field (${text.length} code units)`, where)
      continue
    }
    const held = text.slice(m.start, m.end)
    if (held !== m.string) {
      tally.add(
        `the field holds ${short(held)} where the Name is ${short(m.string)}`,
        where
      )
    }
  }
  return cap(tally.lines())
}

// --- law 3: an interpretation never leaves its input ---------------------------

const READ_SOURCE = /^read:([^:]+):(.+)#(\d+):([0-9a-f]+)$/
const PATTERN_SOURCE = /^pattern:([^@]+)@(\d+)$/

export interface InterpretationPlace {
  readonly record: string
  readonly field: string
  readonly source: string
}

/**
 * Its mention lies in the record and the field of the line the
 * interpretation was made from. A read source names its class and the
 * record it read: the mention must sit on that record, in the field
 * the class reads. A pattern source names the pattern: the mention
 * must sit in the dataset and fields the pattern reads
 * (`patternInputs`, the declaration of checkpoint 03, 6.4).
 */
export const interpretationInputFindings = (
  interps: ReadonlyArray<InterpretationPlace>,
  recordFieldOf: (cls: string) => string | undefined,
  patternInputs: Readonly<Record<string, { readonly dataset: string; readonly fields: ReadonlyArray<string> }>>
): Array<string> => {
  const tally = new Tally()
  for (const i of interps) {
    const where = `${i.record}/${i.field} by ${short(i.source)}`
    const read = READ_SOURCE.exec(i.source)
    if (read !== null) {
      const cls = read[1]!
      const rec = read[2]!
      const expected = `british-library:${rec}`
      if (i.record !== expected) {
        tally.add(`the read read ${short(expected)}, the mention sits on ${short(i.record)}`, where)
        continue
      }
      const field = recordFieldOf(cls)
      if (field === undefined) {
        tally.add(`the read names class ${cls}, the schema holds none`, where)
        continue
      }
      if (i.field !== field) {
        tally.add(`the class reads ${field}, the mention sits in ${i.field}`, where)
      }
      continue
    }
    const pattern = PATTERN_SOURCE.exec(i.source)
    if (pattern !== null) {
      const name = pattern[1]!
      const input = patternInputs[name]
      if (input === undefined) {
        tally.add(`the source names pattern ${name}, none is declared`, where)
        continue
      }
      if (datasetOfRecord(i.record) !== input.dataset) {
        tally.add(`the pattern reads ${input.dataset}, the mention sits on ${short(i.record)}`, where)
        continue
      }
      if (!input.fields.includes(i.field)) {
        tally.add(`the pattern reads ${input.fields.join(", ")}, the mention sits in ${i.field}`, where)
      }
      continue
    }
    tally.add("the source is neither a read nor a declared pattern", where)
  }
  return cap(tally.lines())
}

// --- law 4: identity is the literal ---------------------------------------------

/** No two Names share one string. */
export const duplicateNameFindings = (names: ReadonlyArray<string>): Array<string> => {
  const counts = new Map<string, number>()
  for (const n of names) counts.set(n, (counts.get(n) ?? 0) + 1)
  const found: Array<string> = []
  let dupes = 0
  for (const [n, c] of counts) {
    if (c <= 1) continue
    dupes += 1
    if (found.length < CAP) found.push(`${JSON.stringify(n)} is ${c} Name nodes`)
  }
  if (dupes > 0) found.unshift(`${dupes} strings hold more than one Name node`)
  return found
}

// --- law 5: nothing merges -------------------------------------------------------

/**
 * Resolution adds relations only: the count of every label is the
 * same before and after its rows. The check projects the rows twice —
 * without and with the resolution layer's rows — and compares.
 */
export const labelCountsStable = (
  before: Readonly<Record<string, number>>,
  after: Readonly<Record<string, number>>
): Array<string> => {
  const found: Array<string> = []
  const labels = new Set([...Object.keys(before), ...Object.keys(after)])
  for (const l of Array.from(labels).sort(cmpStr)) {
    const b = before[l] ?? 0
    const a = after[l] ?? 0
    if (a !== b) found.push(`${l}: ${b} before the resolution layer, ${a} after`)
  }
  return found
}

// --- law 6: every lead is declared and grounded ----------------------------------

export interface LeadRow {
  readonly type: string
  readonly heuristic: string
  readonly basis: string
}

/** Its type is a declared type of resolution, its heuristic a
 *  declared name, and its basis is not empty. */
export const leadFindings = (
  leads: ReadonlyArray<LeadRow>,
  declaredTypes: ReadonlySet<string>,
  declaredHeuristics: ReadonlySet<string>
): Array<string> => {
  const tally = new Tally()
  for (const l of leads) {
    if (!declaredTypes.has(l.type)) {
      tally.add(`the lead type ${l.type} is not declared`, `${l.type} by ${l.heuristic}`)
    }
    if (!declaredHeuristics.has(l.heuristic)) {
      tally.add(`the heuristic ${short(l.heuristic)} is not declared`, `${l.type} by ${l.heuristic}`)
    }
    if (l.basis === "") {
      tally.add(`a ${l.type} lead by ${l.heuristic} carries no basis`, "empty basis")
    }
  }
  return cap(tally.lines())
}

// --- law 7: the store agrees with the declared model ------------------------------

/** The document the store holds is the document ontology.yaml declares. */
export const ontologyAgreementFindings = (
  declared: OntologyDoc,
  held: OntologyDoc | undefined
): Array<string> => {
  if (held === undefined) return ["the store holds no ontology document"]
  return cap(ontologyDiffs(declared, held))
}

/** Every node and relation row uses a declared label, type, property
 *  key and property type. */
export const rowModelFindings = (
  doc: OntologyDoc,
  nodes: ReadonlyArray<StoreNode>,
  rels: ReadonlyArray<StoreRel>
): Array<string> => {
  const problems = new Map<string, number>()
  const note = (what: string): void => {
    problems.set(what, (problems.get(what) ?? 0) + 1)
  }
  for (const n of nodes) {
    for (const p of nodeRowProblems(doc, n.label, n.props)) note(p)
  }
  for (const r of rels) {
    for (const p of relRowProblems(doc, r.type, r.fromLabel, r.toLabel, r.props)) note(p)
  }
  if (problems.size === 0) return []
  let rowsOff = 0
  for (const c of problems.values()) rowsOff += c
  const kinds = Array.from(problems.keys()).sort(cmpStr)
  const out = kinds.slice(0, CAP).map((k) => `${problems.get(k)} — ${k}`)
  if (kinds.length > CAP) out.push(`...and ${kinds.length - CAP} more kinds`)
  out.unshift(`${rowsOff} row problems across ${kinds.length} kinds`)
  return out
}

/** The generated model page is the declared model with the store's
 *  own counts. */
export const modelPageFindings = (
  doc: OntologyDoc,
  nodeCounts: Readonly<Record<string, number>>,
  pageText: string | undefined
): Array<string> => {
  if (pageText === undefined) return ["docs/model.md is missing; run build or kolofon model"]
  return pageText === modelPage(doc, nodeCounts)
    ? []
    : ["docs/model.md differs from the declared model; rerun build"]
}

// --- law 8: the store gives back what the projection wrote -------------------------

/** The store's counts per key equal the recorded counts, both ways.
 *  A count of nothing is no row: a recorded 0 against a key the store
 *  never groups (a heuristic that wrote nothing) agrees. */
export const countsAgree = (
  what: string,
  store: Readonly<Record<string, number>>,
  recorded: Readonly<Record<string, number>> | undefined
): Array<string> => {
  if (recorded === undefined) return [`no ${what} counts are recorded`]
  const found: Array<string> = []
  const keys = new Set([...Object.keys(store), ...Object.keys(recorded)])
  for (const k of Array.from(keys).sort(cmpStr)) {
    const a = store[k] ?? 0
    const b = recorded[k] ?? 0
    if (a === b) continue
    if (a === 0) {
      found.push(`${what} ${k}: the store holds none, the record says ${b}`)
    } else if (b === 0) {
      found.push(`${what} ${k}: the store holds ${a}, the record holds none`)
    } else {
      found.push(`${what} ${k}: the store holds ${a}, the record says ${b}`)
    }
  }
  return cap(found)
}

// --- law 9: two builds, one digest --------------------------------------------------

/**
 * The build records the digest of the store it wrote; the check
 * recomputes the store's digest and compares. The gate of the step
 * runs `build` twice and compares the digests the command prints.
 */
export const digestFindings = (recorded: string | undefined, actual: string): Array<string> => {
  if (recorded === undefined) return ["the store-manifest records no digest; rerun build"]
  return recorded === actual
    ? []
    : [`the store's digest is ${actual}, the build recorded ${recorded}`]
}

// --- law 10: every claim of the article is a named query -----------------------------

export interface Claim {
  readonly where: string
  readonly query: string
}

/** Every query the acts and the afterword ask is one the book holds. */
export const claimsFindings = (
  claims: ReadonlyArray<Claim>,
  book: ReadonlySet<string>
): Array<string> => {
  const found: Array<string> = []
  for (const c of claims) {
    if (!book.has(c.query)) {
      found.push(`${c.where} claims ${c.query}, and the book holds no such query`)
    }
  }
  return cap(found)
}

// --- law 11: no result is silently short ----------------------------------------------

export interface QueryResult {
  readonly query: string
  readonly status: string
  readonly rowCount: number
  readonly reason?: string | undefined
}

/** The digest hashed every node and relation, and a zero-row answer
 *  carries its reason. */
export const silentShortfallFindings = (
  digestRows: number,
  nodeCount: number | undefined,
  relCount: number | undefined,
  results: ReadonlyArray<QueryResult>
): Array<string> => {
  const found: Array<string> = []
  if (nodeCount === undefined || relCount === undefined) {
    found.push("the store's counts did not come back")
  } else if (digestRows !== nodeCount + relCount) {
    found.push(
      `the digest hashed ${digestRows} rows; the store holds ${nodeCount} nodes + ${relCount} relations`
    )
  }
  for (const r of results) {
    if (r.rowCount !== 0) continue
    if (r.reason === undefined || r.reason.trim().length === 0) {
      found.push(`${r.query}: 0 rows and no reason`)
    }
  }
  return cap(found)
}

// --- law 12: nothing secret, and the manifest agrees -----------------------------------

/**
 * A tracked file carries no key's value. The patterns are built from
 * parts so this file does not match itself: the first build's law
 * matched its own source, and passed only because the checker was not
 * yet tracked when the gate ran.
 */
export const secretFindings = (
  files: ReadonlyArray<{ readonly name: string; readonly text: string }>
): Array<string> => {
  const keyish = new RegExp(["sk-or-", "v1-", "[A-Za-z0-9]{20,}"].join(""))
  const assigned = new RegExp(
    ["OPENROUTER_API_KEY", "\\s*=\\s*['\"]", "[^'\"]{16,}"].join("")
  )
  const found: Array<string> = []
  for (const f of files) {
    if (keyish.test(f.text)) found.push(`${f.name}: a key-shaped string`)
    if (assigned.test(f.text)) found.push(`${f.name}: an assigned key`)
  }
  return cap(found)
}

export interface ManifestTable {
  readonly dataset: string
  readonly table: string
  readonly file: string
  readonly sha256: string
  readonly rows: number
}

export interface ActualTable {
  readonly file: string
  readonly sha256: string
  readonly rows: number
}

/** Every table's row count and sha256 in MANIFEST.json are true, and
 *  the directory holds no table the manifest does not declare. */
export const manifestAgreementFindings = (
  declared: ReadonlyArray<ManifestTable>,
  actual: ReadonlyArray<ActualTable>,
  listedFiles: ReadonlyArray<string>
): Array<string> => {
  const found: Array<string> = []
  const byFile = new Map(actual.map((a) => [a.file, a]))
  const declaredFiles = new Set(declared.map((d) => d.file))
  for (const d of declared) {
    const a = byFile.get(d.file)
    if (a === undefined) {
      found.push(`${d.file} (${d.dataset}/${d.table}) is declared and missing`)
      continue
    }
    if (a.sha256 !== d.sha256) {
      found.push(`${d.file}: sha256 differs`)
    }
    if (a.rows !== d.rows) {
      found.push(`${d.file}: the manifest says ${d.rows} rows, the file holds ${a.rows}`)
    }
  }
  for (const f of listedFiles) {
    if (!declaredFiles.has(f)) found.push(`${f} sits in data/normalized and the manifest does not declare it`)
  }
  return cap(found)
}

// --- the lint beside the laws: the heuristics name no value ------------------------------

const STRING_TOKEN =
  /\/\*[\s\S]*?\*\/|\/\/[^\n]*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g

const unescapeLiteral = (raw: string): string =>
  raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|[\s\S])/g, (_m, g: string) => {
    if (g.startsWith("u{")) return String.fromCodePoint(parseInt(g.slice(2, -1), 16))
    if (g.startsWith("u") || g.startsWith("x")) {
      return String.fromCodePoint(parseInt(g.slice(1), 16))
    }
    switch (g) {
      case "n": return "\n"
      case "t": return "\t"
      case "r": return "\r"
      case "0": return "\u0000"
      default: return g
    }
  })

/** The string literals of one source text: quoted strings and the
 *  static chunks of template literals, with the comments dropped. */
export const stringLiterals = (text: string): Array<string> => {
  const out: Array<string> = []
  for (const m of text.matchAll(STRING_TOKEN)) {
    const tok = m[0]
    if (tok.startsWith("'") || tok.startsWith('"')) {
      out.push(unescapeLiteral(tok.slice(1, -1)))
      continue
    }
    if (tok.startsWith("`")) {
      // the static chunks of the template, around its ${...} holes
      const body = tok.slice(1, -1).replace(/\$\{[^}]*\}/g, "\u0000")
      for (const chunk of body.split("\u0000")) {
        if (chunk.length > 0) out.push(unescapeLiteral(chunk))
      }
    }
  }
  return out
}

export interface LintSource {
  readonly file: string
  readonly text: string
}

/**
 * The code of a heuristic holds no string of the store outside the
 * notation a dataset declares. `storeNames` are the store's Name
 * strings — the data. `declared` holds what a declaration covers: the
 * Terms (the vocabulary of the readings), the notation a dataset
 * declares (its collection words and abbreviations), the declared
 * heuristic names, and the model's own vocabulary (labels, relation
 * types, property keys). A literal fails when it is a Name and no
 * declaration covers it — a heuristic holding on a value we know.
 */
export const heuristicLintFindings = (
  sources: ReadonlyArray<LintSource>,
  storeNames: ReadonlySet<string>,
  declared: ReadonlySet<string>
): Array<string> => {
  const found: Array<string> = []
  for (const s of sources) {
    for (const lit of stringLiterals(s.text)) {
      if (lit.length < 2) continue
      if (lit.endsWith(".ts") || lit.startsWith("node:")) continue
      if (declared.has(lit)) continue
      if (storeNames.has(lit)) {
        found.push(`${s.file}: the heuristic carries ${short(lit)}, a string of the store no declaration covers`)
      }
    }
  }
  return cap(found)
}
