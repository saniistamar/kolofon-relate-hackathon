/**
 * The article's bake: `kolofon article build`.
 *
 * The page reads one file, article/data/article.json, and nothing else.
 * This command writes it from three places:
 *
 *  - the store, through a snapshot the bake copies for itself (D3), whose
 *    digest must be the one data/store-manifest.json records;
 *  - the article's own questions, article/queries/*.cypher, each planned
 *    against the declared model and run read-only;
 *  - the public tables: the British Library's records, for the words the
 *    page quotes and the shelf it draws; MANIFEST.json for the datasets'
 *    licences and for the columns the hand-off emptied; and the labels
 *    Wikidata gives its identifiers.
 *
 * No number is typed here. A count is a question's rows or a table's
 * field; a quotation is the table's own text.
 */

import { Command } from "effect/cli"
import { Console, Effect, FileSystem } from "effect"
import { DATASETS, parseManifest } from "../domain/manifest.ts"
import { parseOntology } from "../domain/ontology.ts"
import { cmpStr, isJsonObject, parseJson, type Json } from "../domain/json.ts"
import { unrecognizedFindings } from "../domain/questions.ts"
import { parseCsv } from "../platform/csv.ts"
import { KolofonPaths } from "../platform/paths.ts"
import { Relate, RelateError } from "../platform/relate.ts"
import { findingsJson, modelLintFindings, sortedJson } from "./main.ts"
import { digestOf } from "./store-queries.ts"

/* --- small helpers ---------------------------------------------------- */

/** One question file: its header comments, and the statement under them. */
interface Asked {
  readonly id: string
  readonly question: string
  /** Why the answer is empty. Required when the answer is empty. */
  readonly empty?: string
  readonly statement: string
}

const ID = /^[a-z][A-Za-z0-9_-]*$/

function readQuestion(text: string): { asked?: Asked; failures: Array<string> } {
  const failures: Array<string> = []
  const lines = text.replace(/\r\n/g, "\n").split("\n")
  const header = new Map<string, string>()
  let at = 0
  for (; at < lines.length; at += 1) {
    const line = (lines[at] ?? "").trim()
    if (line === "") continue
    if (!line.startsWith("//")) break
    const m = /^\/\/\s*([A-Za-z][A-Za-z-]*):\s*(.*)$/.exec(line)
    if (m !== null) header.set(m[1] ?? "", (m[2] ?? "").trim())
  }
  const statement = lines.slice(at).join("\n").trim()
  const id = header.get("id") ?? ""
  const question = header.get("question") ?? ""
  if (id === "") failures.push("the header carries no id")
  else if (!ID.test(id)) failures.push(`the id "${id}" is not a plain name`)
  if (question === "") failures.push("the header carries no question")
  if (statement === "") failures.push("the file carries no statement")
  const empty = header.get("empty")
  if (failures.length > 0) return { failures }
  return {
    asked: {
      id,
      question,
      statement,
      ...(empty === undefined || empty === "" ? {} : { empty }),
    },
    failures,
  }
}

/** The declared model's vocabulary, read once. */
const vocabulary = Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* KolofonPaths
  const { parsed, failures } = parseOntology(new TextDecoder().decode(yield* fs.readFile(paths.ontology)))
  if (parsed === undefined || failures.length > 0) {
    return yield* new RelateError({ message: "article: ontology.yaml refused" })
  }
  const labels = new Set<string>()
  const types = new Set<string>()
  const propertyKeys = new Set<string>()
  for (const node of Object.values(parsed.doc.nodes)) {
    labels.add(node.label)
    for (const key of Object.keys(node.properties)) propertyKeys.add(key)
  }
  for (const relation of Object.values(parsed.doc.relationships)) {
    types.add(relation.type)
    for (const key of Object.keys(relation.properties)) propertyKeys.add(key)
  }
  return { labels, types, propertyKeys }
})

/* The catalogue's fields the page may print. Nothing outside this list
   reaches the page. */
const FIELDS = [
  "title", "date_range", "extent", "physical_characteristics", "language", "script",
  "place_of_origin", "ancestor_title", "custodial_history", "source_of_acquisition",
  "scope_and_content", "url",
] as const

/** The records the article quotes or draws, by shelfmark. */
const QUOTED = [
  "Add MS 12274", "Add MS 12276", "Add MS 12277", "Add MS 12278", "Add MS 12279", "Add MS 12284",
  "Add MS 12321", "Add MS 12334", "Add MS 12336", "Add MS 18578", "MSS Jav 25", "MSS Jav 31",
  "MSS Jav 61", "MSS Malay A 3", "Or 14858",
] as const

const DISPLAY: Readonly<Record<string, string>> = {
  "british-library": "British Library",
  dreamsea: "DREAMSEA",
  wikisource: "Balinese Wikisource",
  wikidata: "Wikidata",
  "kb-gazetteer": "KB gazetteer",
}

/** A whole word, in the catalogue's own sense: a letter either side means
    another word. The class is the Latin letters the catalogue uses. */
const hasWord = (text: string, word: string): boolean =>
  new RegExp(`(^|[^A-Za-zÀ-ɏ])${word}(?=$|[^A-Za-zÀ-ɏ])`).test(text)

/** Shelfmark order: the prefix, then the number, then the rest. */
function shelfKey(reference: string): readonly [string, number, string] {
  const m = /^(.*?)\s+(\d+)(\s.*)?$/.exec(reference.trim())
  return m === null ? [reference.trim(), 0, ""] : [m[1] ?? "", Number(m[2] ?? 0), (m[3] ?? "").trim()]
}

function compareShelf(a: string, b: string): number {
  const [pa, na, sa] = shelfKey(a)
  const [pb, nb, sb] = shelfKey(b)
  if (pa !== pb) return pa < pb ? -1 : 1
  if (na !== nb) return na - nb
  return sa < sb ? -1 : sa > sb ? 1 : 0
}

/* --- the command ------------------------------------------------------ */

export const articleBuild = Command.make("build", {}, () =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths

    const articleDir = `${paths.root}/article`
    const questionsDir = `${articleDir}/queries`
    const out = `${articleDir}/data/article.json`

    /* D3: the bake reads a store it copied itself. The snapshot lives in
       the article's cache, not in node_modules: pnpm owns that directory
       and may empty it under it. */
    const snapshotDir = `${articleDir}/.cache/bake`
    const snapshot = `${snapshotDir}/store.rl`
    yield* fs.makeDirectory(snapshotDir, { recursive: true })
    yield* fs.copyFile(paths.store, snapshot)

    const digest = yield* digestOf(relate, snapshot)
    const manifestBytes = yield* fs.readFile(`${paths.data}/store-manifest.json`)
    const manifestValue = parseJson(new TextDecoder().decode(manifestBytes))
    const recorded = manifestValue !== null && typeof manifestValue === "object" && !Array.isArray(manifestValue)
      ? (manifestValue as Record<string, Json>)["digest"]
      : undefined
    if (recorded !== digest.hash) {
      return yield* new RelateError({
        message: `article: the snapshot's digest ${digest.hash} is not the one the build recorded (${String(recorded)})`,
      })
    }

    const vocab = yield* vocabulary

    /* The questions: one file each, all planned before any runs. */
    const names = (yield* fs.readDirectory(questionsDir)).filter((name) => name.endsWith(".cypher")).sort(cmpStr)
    if (names.length === 0) {
      return yield* new RelateError({ message: "article: article/queries holds no question" })
    }
    const questions = new Map<string, Asked>()
    const refused: Array<string> = []
    for (const name of names) {
      const text = yield* fs.readFileString(`${questionsDir}/${name}`)
      const parsed = readQuestion(text)
      for (const failure of parsed.failures) refused.push(`article/queries/${name}: ${failure}`)
      if (parsed.asked === undefined) continue
      const seen = questions.get(parsed.asked.id)
      if (seen !== undefined) refused.push(`article/queries/${name}: the id "${parsed.asked.id}" is already taken`)
      else questions.set(parsed.asked.id, parsed.asked)
    }
    if (refused.length > 0) {
      for (const line of refused) yield* Console.error(`FAIL: ${line}`)
      return yield* new RelateError({ message: `article: ${refused.length} refusal(s) in the questions` })
    }

    const baked: Record<string, Json> = {}
    for (const question of questions.values()) {
      const modelFindings = modelLintFindings(question.statement, {}, vocab)
      if (modelFindings.length > 0) {
        return yield* new RelateError({
          message: `article: ${question.id} refused by the model — ${modelFindings.join("; ")}`,
        })
      }
      const plan = yield* relate.explainEnvelope(snapshot, question.statement)
      const engineFindings = unrecognizedFindings(findingsJson(plan))
      if (engineFindings.length > 0) {
        return yield* new RelateError({
          message: `article: ${question.id} refused by the engine — ${engineFindings.map((f) => f.title).join("; ")}`,
        })
      }
      const env = yield* relate.queryEnvelope(snapshot, question.statement)
      if (env.rows.length === 0 && question.empty === undefined) {
        return yield* new RelateError({
          message: `article: ${question.id} answers nothing and the file names no reason`,
        })
      }
      baked[question.id] = {
        question: question.question,
        statement: question.statement,
        columns: env.columns as unknown as Json,
        rows: env.rows as unknown as Json,
        ...(question.empty === undefined ? {} : { empty: question.empty }),
      }
      yield* Console.log(
        `article: ${question.id.padEnd(14)} ${String(env.rows.length).padStart(4)} row(s)` +
          (env.rows.length === 0 ? " · empty, with its reason" : ""),
      )
    }

    /* The records: the catalogue's own words, field for field. */
    const cells = parseCsv(new TextDecoder().decode(yield* fs.readFile(`${paths.normalized}/bl_record.csv`)))
    const head = cells[0] ?? []
    const rows = cells.slice(1).filter((row) => row.some((cell) => cell !== ""))
    const field = (row: readonly string[], name: string): string => {
      const at = head.indexOf(name)
      return at < 0 ? "" : (row[at] ?? "")
    }
    const byReference = new Map(rows.map((row) => [field(row, "reference").trim(), row]))
    const records: Record<string, Json> = {}
    for (const reference of QUOTED) {
      const row = byReference.get(reference)
      if (row === undefined) {
        return yield* new RelateError({ message: `article: the table holds no record ${reference}` })
      }
      records[reference] = Object.fromEntries(FIELDS.map((name) => [name, field(row, name)]))
    }

    /* The shelf: one square a record, coloured by the collectors its text names. */
    const gift = new Set(["Add MS 12277", "Add MS 12278"])
    const paper = new Set(["Add MS 12321", "Add MS 12334", "Add MS 12336"])
    const shelf = rows
      .map((row) => ({ reference: field(row, "reference").trim(), row }))
      .sort((a, b) => compareShelf(a.reference, b.reference))
      .map(({ reference, row }) => {
        const text = [
          field(row, "custodial_history"),
          field(row, "source_of_acquisition"),
          field(row, "scope_and_content"),
        ].join("\n")
        const named = [hasWord(text, "Crawfurd"), hasWord(text, "Mackenzie"), hasWord(text, "Raffles")]
        const count = named.filter(Boolean).length
        const colour = count === 0 ? 0 : count > 1 ? 4 : named[0] === true ? 1 : named[1] === true ? 2 : 3
        return {
          r: reference,
          c: colour,
          m: gift.has(reference) ? "g" : paper.has(reference) ? "p" : "",
        } as Json
      })

    /* The silences: a fact of the table, not of the graph. The store keeps
       a mention only where a read found a name, so "the field is not
       empty" is counted here, where the field is. */
    const bought = rows.filter((row) => /Purchased from John Crawfurd, 1842/.test(field(row, "source_of_acquisition")))
    const silent = {
      total: bought.length,
      withHistory: bought.filter((row) => field(row, "custodial_history") !== "").length,
    } as Json

    /* The plate: the record's own numbers, or none. */
    const plateRow = byReference.get("Add MS 12277")
    const phys = plateRow === undefined ? "" : field(plateRow, "physical_characteristics")
    const extent = plateRow === undefined ? "" : field(plateRow, "extent")
    const words: Readonly<Record<string, number>> = { one: 1, two: 2, three: 3, four: 4, five: 5 }
    const countOf = (text: string, pattern: RegExp): number | undefined => {
      const m = pattern.exec(text)
      const raw = m?.[1] ?? m?.[2]
      if (raw === undefined) return undefined
      const n = words[raw] ?? Number(raw)
      return Number.isFinite(n) && n > 0 ? n : undefined
    }
    const leaves = countOf(phys, /(\d+)\s+ff\b/) ?? countOf(extent, /(\d+)\s+folios/)
    const mm = /Dimensions:\s*(\d+)\s*x\s*(\d+)\s*mm/.exec(phys)
    const linesPerLeaf = countOf(phys, /(\d+)\s+lines of text per page/)
    const holes = countOf(phys, /(one|two|three|four|five|\d+)\s+holes/)
    const plate: Json = leaves !== undefined && mm !== null && linesPerLeaf !== undefined && holes !== undefined
      ? {
        record: "Add MS 12277",
        source: "physical_characteristics",
        leaves,
        leafMm: [Number(mm[1]), Number(mm[2])],
        linesPerLeaf,
        holes,
      }
      : null

    /* The attribution: the five datasets and their licences, from the manifest. */
    const manifestText = new TextDecoder().decode(yield* fs.readFile(`${paths.normalized}/MANIFEST.json`))
    const manifest = parseManifest(manifestText)
    if (manifest.manifest === undefined || manifest.failures.length > 0) {
      return yield* new RelateError({ message: "article: MANIFEST.json refused" })
    }

    /* What the hand-off left out: for each table, the columns it emptied
     * and how many rows each carried. The manifest says it, and the page
     * prints it, so a reader knows what the store does not hold. */
    const manifestRaw = parseJson(manifestText)
    if (!isJsonObject(manifestRaw) || !Array.isArray(manifestRaw["tables"])) {
      return yield* new RelateError({ message: "article: MANIFEST.json carries no tables" })
    }
    const leftout: Array<Json> = []
    for (const table of manifestRaw["tables"]) {
      if (!isJsonObject(table) || typeof table["table"] !== "string" || !isJsonObject(table["gates_applied"])) continue
      for (const [column, rows] of Object.entries(table["gates_applied"])) {
        if (typeof rows === "number") leftout.push({ table: table["table"], column, rows } as Json)
      }
    }

    /* Wikidata's labels: the qids the store holds as literals, with the
     * names the fetched table gives them. A public table, read as it stands. */
    const labelCells = parseCsv(new TextDecoder().decode(yield* fs.readFile(`${paths.normalized}/wikidata_labels.csv`)))
    const labelHead = labelCells[0] ?? []
    const at = (head: ReadonlyArray<string>, name: string): number => head.indexOf(name)
    const labels: Record<string, Json> = {}
    for (const row of labelCells.slice(1)) {
      const qid = (row[at(labelHead, "qid")] ?? "").trim()
      const label = (row[at(labelHead, "label_en")] ?? "").trim() || (row[at(labelHead, "label_fallback")] ?? "").trim()
      if (qid.length > 0 && label.length > 0) labels[qid] = label
    }
    const licences = new Map<string, string>()
    for (const table of manifest.manifest.tables) {
      const seen = licences.get(table.dataset)
      if (seen !== undefined && seen !== table.licence) {
        return yield* new RelateError({
          message: `article: ${table.dataset}'s tables disagree about the licence (${seen} vs ${table.licence})`,
        })
      }
      licences.set(table.dataset, table.licence)
    }
    const attribution: Array<Json> = []
    for (const dataset of DATASETS) {
      const licence = licences.get(dataset.name)
      if (licence === undefined) {
        return yield* new RelateError({ message: `article: MANIFEST.json carries no licence for ${dataset.name}` })
      }
      attribution.push({ dataset: DISPLAY[dataset.name] ?? dataset.name, licence })
    }

    const file: Json = {
      digest: digest.hash,
      attribution,
      plate,
      queries: baked,
      records,
      shelf,
      silent,
      counts: { records: rows.length },
      labels,
      leftout,
    }
    yield* fs.writeFileString(out, sortedJson(file) + "\n")
    yield* fs.remove(snapshot)
    yield* Console.log(
      `article: wrote article/data/article.json · ${questions.size} questions · ` +
        `${rows.length} records · ${shelf.length} squares · digest ${digest.hash.slice(0, 16)}`,
    )
  }),
)

export const article = Command.make("article").pipe(
  Command.withDescription("The article's data: the bake that writes article.json"),
  Command.withSubcommands([articleBuild]),
)
