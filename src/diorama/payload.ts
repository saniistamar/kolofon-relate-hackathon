/**
 * The diorama's payload: everything the page shows, computed from the
 * repository's own facts. The rows come from the store through the
 * Relate service with the digest's own statements; the laws come from
 * the check command's stdout; the stages count the pipeline's steps;
 * the questions and the story blocks carry the files the other
 * commands wrote, faithfully or not at all.
 *
 * Deterministic by construction: every collection is sorted, no
 * timestamp, no random order — two builds see the same payload.
 */
import { Schema } from "effect"
import { Effect } from "effect"
import { FileSystem } from "effect"
import { createHash } from "node:crypto"
import { cmpStr, isJsonObject, type Json } from "../domain/json.ts"
import { EMPTY_REASON, parseQuestionFile } from "../domain/questions.ts"
import { parseBlocksDoc } from "../domain/blocks.ts"
import { KolofonPaths, type KolofonPathsShape } from "../platform/paths.ts"
import { Relate, RelateError, type RelateShape } from "../platform/relate.ts"

export class DioramaError extends Schema.TaggedError<DioramaError>()("DioramaError", {
  message: Schema.String
}) {}

export type BuildPayloadError = RelateError | DioramaError

export type BuildPayloadR = Relate | KolofonPaths | FileSystem.FileSystem

/* --- the payload's shape, the page's contract -------------------------- */

export type PropValue = string | number | boolean | null
export type PayloadProps = { readonly [key: string]: PropValue }

export interface PayloadNode {
  readonly label: string
  readonly name: string
  readonly props: PayloadProps
}

export interface PayloadRelation {
  readonly type: string
  readonly fromLabel: string
  readonly from: string
  readonly toLabel: string
  readonly to: string
  readonly props: PayloadProps
}

export interface PayloadLaw {
  readonly n: number
  readonly text: string
  readonly holds: boolean
  readonly detail: string
}

export interface PayloadStage {
  readonly id: string
  readonly label: string
  readonly count: number
  readonly note: string
}

export interface PayloadQuestion {
  readonly id: string
  readonly question: string
  readonly statement: string
  readonly rows: number
  readonly columns: ReadonlyArray<string>
  readonly sample: ReadonlyArray<ReadonlyArray<string>>
  readonly reason?: string
}

export interface PayloadAnchor {
  readonly claim: string
  readonly hit: boolean
  readonly evidence: ReadonlyArray<string>
  readonly reason?: string
}

export interface PayloadBlock {
  readonly id: string
  readonly title: string
  readonly anchors: ReadonlyArray<PayloadAnchor>
}

export interface DioramaPayload {
  readonly meta: {
    readonly name: string
    readonly digest: string
    readonly rows: number
    readonly nodes: number
    readonly relations: number
    readonly builtFrom: string
    readonly focus: { readonly label: string; readonly name: string }
    readonly laws: ReadonlyArray<PayloadLaw>
    readonly stages: ReadonlyArray<PayloadStage>
    readonly questions: ReadonlyArray<PayloadQuestion>
    readonly blocks: ReadonlyArray<PayloadBlock>
  }
  readonly nodes: ReadonlyArray<PayloadNode>
  readonly relations: ReadonlyArray<PayloadRelation>
}

/* --- the digest's own statements (src/cli/main.ts NODE_ROWS / REL_ROWS) -- */

/** Keep these verbatim with the digest command's two statements. */
const NODE_ROWS =
  "MATCH (n) RETURN labels(n)[0] AS l, n.name AS name, properties(n) AS p"
const REL_ROWS =
  "MATCH (a)-[r]->(b) RETURN labels(a)[0] AS al, a.name AS an, type(r) AS t, " +
  "labels(b)[0] AS bl, b.name AS bn, properties(r) AS p"

const FOCUS = { label: "Manuscript", name: "Add MS 12277" } as const

/* --- small helpers ------------------------------------------------------ */

/** A filesystem call that fails as a DioramaError naming what it read. */
const orDiorama = (what: string) =>
  <A, E>(effect: Effect.Effect<A, E>): Effect.Effect<A, DioramaError> =>
    Effect.mapError(effect, (e) => new DioramaError({ message: `${what}: ${String(e)}` }))

const parsedJson = (text: string, what: string): Effect.Effect<Json, DioramaError> =>
  Effect.try({
    try: () => JSON.parse(text) as Json,
    catch: (e) => new DioramaError({ message: `${what}: does not parse: ${String(e)}` })
  })

const propValue = (v: Json): PropValue => {
  if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
    return v
  }
  // the engine's property values are flat primitives; a nested value
  // (which never happens today) keeps its JSON text so nothing is lost
  return JSON.stringify(v)
}

const propsOf = (v: Json): PayloadProps => {
  const out: { [key: string]: PropValue } = {}
  if (!isJsonObject(v)) return out
  for (const key of Object.keys(v)) out[key] = propValue(v[key] ?? null)
  return out
}

const rowOfLine = (line: string, what: string): Effect.Effect<{ readonly [k: string]: Json }, DioramaError> =>
  Effect.map(
    parsedJson(line, what),
    (v) => (isJsonObject(v) ? v : {})
  )

const strAt = (row: { readonly [k: string]: Json }, key: string): string => {
  const v = row[key]
  return typeof v === "string" ? v : v === undefined || v === null ? "" : String(v)
}

const cellText = (v: Json | undefined): string => {
  if (v === undefined || v === null) return ""
  if (typeof v === "string") return v
  if (typeof v === "number" || typeof v === "boolean") return String(v)
  return JSON.stringify(v)
}

/* --- the store's rows and the digest, one pass --------------------------- */

interface StoreRows {
  readonly digest: string
  readonly rows: number
  readonly nodes: ReadonlyArray<PayloadNode>
  readonly relations: ReadonlyArray<PayloadRelation>
}

const storeRows = (
  relate: RelateShape,
  store: string
): Effect.Effect<StoreRows, BuildPayloadError> =>
  Effect.gen(function*() {
    const nodeLines = yield* relate.queryLines(store, NODE_ROWS)
    const relLines = yield* relate.queryLines(store, REL_ROWS)
    const sortedNodes = nodeLines.slice().sort(cmpStr)
    const sortedRels = relLines.slice().sort(cmpStr)
    // the digest, the same recipe the `kolofon digest` command runs:
    // sha256 over each statement's sorted engine lines, each with \n
    const h = createHash("sha256")
    for (const lines of [sortedNodes, sortedRels]) {
      for (const line of lines) {
        h.update(line, "utf8")
        h.update("\n", "utf8")
      }
    }
    const nodes: Array<PayloadNode> = []
    for (const line of sortedNodes) {
      const row = yield* rowOfLine(line, "the store's node rows")
      nodes.push({ label: strAt(row, "l"), name: strAt(row, "name"), props: propsOf(row["p"] ?? null) })
    }
    const relations: Array<PayloadRelation> = []
    for (const line of sortedRels) {
      const row = yield* rowOfLine(line, "the store's relation rows")
      relations.push({
        type: strAt(row, "t"),
        fromLabel: strAt(row, "al"),
        from: strAt(row, "an"),
        toLabel: strAt(row, "bl"),
        to: strAt(row, "bn"),
        props: propsOf(row["p"] ?? null)
      })
    }
    return { digest: h.digest("hex"), rows: sortedNodes.length + sortedRels.length, nodes, relations }
  })

/* --- the laws, out of the check command's own stdout ---------------------- */

/**
 * The verdict the check printed. When the check fails, the failure
 * bullets name files, not laws — the law a bullet belongs to is read
 * from the bullet's own text when it says "law N", and every law
 * without an attributed bullet reports the failure too: the page must
 * not claim a law holds when the check said otherwise.
 */
const lawsFromCheckStdout = (stdout: string): Array<PayloadLaw> => {
  const laws: Array<PayloadLaw> = []
  const failures: Array<string> = []
  let passed: boolean | undefined
  for (const line of stdout.split(/\r?\n/)) {
    const law = /^law (\d+): (.*)$/.exec(line)
    if (law !== null) {
      laws.push({ n: Number(law[1]), text: law[2]!.trim(), holds: true, detail: "" })
      continue
    }
    if (/^CHECK PASSED:/.test(line)) {
      passed = true
      continue
    }
    if (/^CHECK FAILED:/.test(line)) {
      passed = false
      continue
    }
    const bullet = /^ - (.+)$/.exec(line)
    if (bullet !== null && passed === false) failures.push(bullet[1]!.trim())
  }
  if (passed !== true) {
    const byLaw = new Map<number, Array<string>>()
    const unattributed: Array<string> = []
    for (const f of failures) {
      const m = /law (\d+)/.exec(f)
      if (m !== null) {
        const n = Number(m[1])
        const list = byLaw.get(n) ?? []
        list.push(f)
        byLaw.set(n, list)
      } else {
        unattributed.push(f)
      }
    }
    const first = laws[0]
    if (first !== undefined && unattributed.length > 0) {
      byLaw.set(first.n, [...(byLaw.get(first.n) ?? []), ...unattributed])
    }
    return laws.map((law) => {
      const detail = byLaw.get(law.n) ?? []
      return {
        n: law.n,
        text: law.text,
        holds: detail.length === 0,
        detail: detail.join("\n")
      }
    })
  }
  return laws
}

const lawsFromCheck = (
  relate: RelateShape,
  root: string
): Effect.Effect<ReadonlyArray<PayloadLaw>, RelateError> =>
  Effect.map(
    relate.runCaptured(process.execPath, [`${root}/dist/cli/main.js`, "check"]),
    (r) => lawsFromCheckStdout(r.stdout)
  )

/* --- the stages, counted from the repository's own facts ------------------ */

interface Manifest {
  readonly tables: number
  readonly totalRows: number
  readonly families: ReadonlyArray<string>
}

const manifestOf = (
  fs: FileSystem.FileSystem,
  file: string
): Effect.Effect<Manifest, DioramaError> =>
  Effect.gen(function*() {
    const exists = yield* Effect.orElseSucceed(fs.exists(file), () => false)
    if (!exists) {
      return yield* new DioramaError({
        message: `${file}: the normalized manifest is missing; the normalise stage has nothing to count`
      })
    }
    const json = yield* Effect.flatMap(
      fs.readFileString(file).pipe(orDiorama(`read ${file}`)),
      (text) => parsedJson(text, file)
    )
    if (!isJsonObject(json)) {
      return yield* new DioramaError({ message: `${file}: the manifest is not a map` })
    }
    const tables = Array.isArray(json["tables"]) ? json["tables"] : []
    let totalRows = 0
    const families = new Set<string>()
    for (const t of tables) {
      if (!isJsonObject(t)) continue
      const rows = t["rows"]
      if (typeof rows === "number") totalRows += rows
      const name = t["table"]
      if (typeof name === "string") families.add(name.split("_")[0] ?? name)
    }
    return { tables: tables.length, totalRows, families: Array.from(families).sort(cmpStr) }
  })

const readFileOr = (
  fs: FileSystem.FileSystem,
  file: string,
  fallback: string
): Effect.Effect<string, DioramaError> =>
  Effect.flatMap(Effect.orElseSucceed(fs.exists(file), () => false), (exists) =>
    exists
      ? fs.readFileString(file).pipe(orDiorama(`read ${file}`))
      : Effect.succeed(fallback)
  )

const DATASET_NAMES: { readonly [prefix: string]: string } = {
  bl: "British Library",
  dreamsea: "DREAMSEA",
  kb: "KB",
  wikidata: "Wikidata",
  wikisource: "Wikisource"
}

const datasetLabel = (prefix: string): string => DATASET_NAMES[prefix] ?? prefix

const cacheLines = (
  fs: FileSystem.FileSystem,
  dir: string
): Effect.Effect<number, DioramaError> =>
  Effect.gen(function*() {
    if (!(yield* Effect.orElseSucceed(fs.exists(dir), () => false))) return 0
    const names = (yield* fs.readDirectory(dir).pipe(orDiorama(`list ${dir}`)))
      .filter((n) => n.endsWith(".jsonl"))
      .sort(cmpStr)
    let count = 0
    for (const name of names) {
      const text = yield* fs
        .readFileString(`${dir}/${name}`)
        .pipe(orDiorama(`read ${dir}/${name}`))
      for (const line of text.split(/\r?\n/)) if (line.trim().length > 0) count += 1
    }
    return count
  })

/* --- the questions, out of queries/results -------------------------------- */

interface RawResult {
  readonly [key: string]: Json
}

const questionOf = (
  fs: FileSystem.FileSystem,
  queriesDir: string,
  id: string,
  fallback: string
): Effect.Effect<{ readonly question: string; readonly statement: string }, DioramaError> =>
  Effect.flatMap(Effect.orElseSucceed(fs.exists(`${queriesDir}/${id}.cypher`), () => false), (exists) => {
    if (!exists) return Effect.succeed({ question: fallback, statement: "" })
    return Effect.map(
      fs.readFileString(`${queriesDir}/${id}.cypher`).pipe(orDiorama(`read ${id}.cypher`)),
      (text) => {
        const q = parseQuestionFile(text)
        return { question: q.question === "" ? fallback : q.question, statement: q.statement }
      }
    )
  })

const sampleOf = (columns: ReadonlyArray<string>, rows: ReadonlyArray<Json>): Array<Array<string>> => {
  const out: Array<Array<string>> = []
  for (const row of rows.slice(0, 5)) {
    if (Array.isArray(row)) {
      out.push(row.map((cell) => cellText(cell)))
      continue
    }
    if (!isJsonObject(row)) {
      out.push([cellText(row)])
      continue
    }
    out.push(columns.map((c) => cellText(row[c])))
  }
  return out
}

const questionsFrom = (
  fs: FileSystem.FileSystem,
  paths: KolofonPathsShape
): Effect.Effect<ReadonlyArray<PayloadQuestion>, DioramaError> =>
  Effect.gen(function*() {
    if (!(yield* Effect.orElseSucceed(fs.exists(paths.results), () => false))) return []
    const names = (yield* fs.readDirectory(paths.results).pipe(orDiorama(`list ${paths.results}`)))
      .filter((n) => n.endsWith(".json"))
      .sort(cmpStr)
    const out: Array<PayloadQuestion> = []
    for (const name of names) {
      const id = name.replace(/\.json$/, "")
      const rawJson: Json = yield* Effect.flatMap(
        fs.readFileString(`${paths.results}/${name}`).pipe(orDiorama(`read ${name}`)),
        (text) => parsedJson(text, `${paths.results}/${name}`)
      )
      if (!isJsonObject(rawJson)) {
        return yield* new DioramaError({ message: `${paths.results}/${name}: the result is not a map` })
      }
      const raw: RawResult = rawJson
      const fileQuestion = typeof raw["question"] === "string" ? raw["question"] : ""
      const q = yield* questionOf(fs, paths.queries, id, fileQuestion)
      const rowCount = typeof raw["rowCount"] === "number"
        ? raw["rowCount"]
        : Array.isArray(raw["rows"]) ? raw["rows"].length : 0
      const columns = Array.isArray(raw["columns"])
        ? raw["columns"].filter((c): c is string => typeof c === "string")
        : []
      const rows = Array.isArray(raw["rows"]) ? raw["rows"] : []
      const reason = typeof raw["reason"] === "string"
        ? raw["reason"]
        : rowCount === 0 ? EMPTY_REASON : undefined
      out.push({
        id,
        question: q.question,
        statement: q.statement,
        rows: rowCount,
        columns,
        sample: sampleOf(columns, rows),
        ...(reason === undefined ? {} : { reason })
      })
    }
    return out
  })

/* --- the story blocks, out of analysis/blocks.yaml and its outline check --- */

/**
 * The outline check's markdown (`kolofon blocks` writes it): the table
 * per block gives each anchor's verdict, the evidence bullets give the
 * rows. An anchor without a verdict is left out — the page must not
 * call an anchor failed when nobody has run it.
 */
interface OutlineEntry {
  readonly verdict: string
  readonly found: string
  readonly evidence: ReadonlyArray<string>
  readonly reason?: string
}

const unescapeTable = (s: string): string => s.replace(/\\\|/g, "|").trim()

const outlineFrom = (md: string): Map<string, Map<string, OutlineEntry>> => {
  const blocks = new Map<string, Map<string, OutlineEntry>>()
  let block = ""
  let evidenceFor: string | undefined
  for (const line of md.split(/\r?\n/)) {
    const head = /^## (.+)$/.exec(line)
    if (head !== null) {
      const title = head[1]!
      block = / — /.test(title) ? title.split(" — ")[0]!.trim() : ""
      evidenceFor = undefined
      continue
    }
    if (block === "") continue
    const row = /^\| ([^|]+) \| ([^|]+) \| ([^|]+) \| (hit|miss|lint-refused|error) \|$/.exec(line.trim())
    if (row !== null) {
      const name = unescapeTable(row[1]!)
      const byAnchor = blocks.get(block) ?? new Map<string, OutlineEntry>()
      byAnchor.set(name, {
        verdict: row[4]!,
        found: unescapeTable(row[3]!),
        evidence: []
      })
      blocks.set(block, byAnchor)
      evidenceFor = undefined
      continue
    }
    const evidenceHead = /^- (.+):$/.exec(line.trim())
    if (evidenceHead !== null) {
      evidenceFor = evidenceHead[1]!
      continue
    }
    const evidenceLine = /^  - (.+)$/.exec(line)
    if (evidenceLine !== null && evidenceFor !== undefined) {
      const byAnchor = blocks.get(block)
      const entry = byAnchor === undefined ? undefined : byAnchor.get(evidenceFor)
      if (entry !== undefined) {
        byAnchor?.set(evidenceFor, { ...entry, evidence: [...entry.evidence, evidenceLine[1]!.trim()] })
      }
      continue
    }
    const reasonLine = /^- (.+): (.+)$/.exec(line.trim())
    if (reasonLine !== null) {
      const byAnchor = blocks.get(block)
      const entry = byAnchor === undefined ? undefined : byAnchor.get(reasonLine[1]!)
      if (entry !== undefined) {
        byAnchor?.set(reasonLine[1]!, { ...entry, reason: reasonLine[2]! })
      }
    }
  }
  return blocks
}

const blocksFrom = (
  fs: FileSystem.FileSystem,
  root: string
): Effect.Effect<ReadonlyArray<PayloadBlock>, DioramaError> =>
  Effect.gen(function*() {
    const yamlFile = `${root}/analysis/blocks.yaml`
    const text = yield* readFileOr(fs, yamlFile, "")
    if (text === "") return []
    const { doc, failures } = parseBlocksDoc(text)
    if (doc === undefined || failures.length > 0) {
      return yield* new DioramaError({
        message: `analysis/blocks.yaml: ${failures.join("; ") || "holds no blocks"}`
      })
    }
    const outlineFile = `${root}/docs/outline-check.md`
    const outline = outlineFrom(yield* readFileOr(fs, outlineFile, ""))
    const out: Array<PayloadBlock> = []
    for (const block of doc.blocks) {
      const byAnchor = outline.get(block.id)
      if (byAnchor === undefined) continue
      const anchors: Array<PayloadAnchor> = []
      for (const anchor of block.anchors) {
        const entry = byAnchor.get(anchor.name)
        if (entry === undefined) continue
        const hit = entry.verdict === "hit"
        const reason = !hit ? (entry.reason ?? entry.found) : entry.reason
        anchors.push({
          claim: anchor.text,
          hit,
          evidence: entry.evidence,
          ...(reason === undefined ? {} : { reason })
        })
      }
      if (anchors.length === 0) continue
      out.push({ id: block.id, title: block.title, anchors })
    }
    return out.sort((a, b) => cmpStr(a.id, b.id))
  })

/* --- the payload ---------------------------------------------------------- */

export const buildPayload = (): Effect.Effect<DioramaPayload, BuildPayloadError, BuildPayloadR> =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const paths = yield* KolofonPaths
    const fs = yield* FileSystem.FileSystem
    const root = paths.root.replace(/[\\/]+$/, "")

    const store = yield* storeRows(relate, paths.store)
    const laws = yield* lawsFromCheck(relate, root)
    const manifest = yield* manifestOf(fs, `${paths.normalized}/MANIFEST.json`)
    const read = yield* cacheLines(fs, paths.calls)
    const questions = yield* questionsFrom(fs, paths)
    const blocks = yield* blocksFrom(fs, root)

    const builtFrom = manifest.families.map(datasetLabel).join(", ")
    const stages: ReadonlyArray<PayloadStage> = [
      {
        id: "fetch",
        label: "Fetch",
        count: manifest.families.length,
        note: `pulled the ${manifest.families.length} open datasets from their publishers: ${builtFrom}`
      },
      {
        id: "normalise",
        label: "Normalise",
        count: manifest.totalRows,
        note: `normalised ${manifest.tables} tables, ${manifest.totalRows} rows, into one schema`
      },
      {
        id: "read",
        label: "Read",
        count: read,
        note: `the model read the prose into ${read} cached readings, each a verbatim span`
      },
      {
        id: "rows",
        label: "Rows",
        count: store.relations.length,
        note: `the projection wrote ${store.relations.length} relation rows, evidence on every one`
      },
      {
        id: "project",
        label: "Project",
        count: store.rows,
        note: `the store holds ${store.nodes.length} nodes and ${store.relations.length} relations`
      },
      {
        id: "check",
        label: "Check",
        count: laws.length,
        note: laws.every((l) => l.holds)
          ? `all ${laws.length} laws hold against the store`
          : `the check does not pass: ${laws.filter((l) => !l.holds).length} of ${laws.length} laws fail`
      }
    ]

    return {
      meta: {
        name: "Kolofon",
        digest: store.digest,
        rows: store.rows,
        nodes: store.nodes.length,
        relations: store.relations.length,
        builtFrom,
        focus: { label: FOCUS.label, name: FOCUS.name },
        laws,
        stages,
        questions,
        blocks
      },
      nodes: store.nodes,
      relations: store.relations
    }
  })
