/**
 * The command line. One Effect program, one tree of commands, each
 * command a pure domain call wrapped in the services it needs.
 *
 * stdout carries the program's own answer and nothing else: the
 * logger is turned to stderr so a machine can read stdout.
 *
 * Commands: version, schema, rows, read, build, article, model,
 * digest, query, outline; the check is ./check.ts. Every relate
 * statement feeds on stdin and runs with
 * --read-only and --max-rows 0; the envelope's `truncated` flag is
 * checked. A named query is a typed record, linted twice before it
 * runs: the engine's own EXPLAIN refuses what the store does not know,
 * and the declared model refuses a label, a relation type, a property
 * key or a param the record did not declare. The build reads the
 * ledger of verdicts: a reject suppresses a lead, an accept marks it
 * decided. The build's ontology step is the one writable path, and it
 * records the store's digest in the manifest for law 9. The check
 * prints one line per law — the twelve laws of kolofon/004 D9, as the
 * pure functions of src/domain/laws.ts decide them — and exits 0 when
 * they hold.
 */

import { NodeRuntime, NodeServices } from "@effect/platform-node"
import { ChildProcess, ChildProcessSpawner } from "effect/process"
import { FetchHttpClient } from "effect/http"
import { Command, Flag, Argument } from "effect/cli"
import { FileSystem, Path } from "effect"
import { Console, Effect, Layer, Logger, Option } from "effect"
import { Digest } from "effect/crypto"
import type { PlatformError } from "effect/PlatformError"
import { pins } from "../domain/pins.ts"
import { canonicalJson, cmpStr, parseJson, type Json } from "../domain/json.ts"
import {
  parseOntology,
  cypherStringLiteral,
  type OntologyDoc,
  type ParsedOntology
} from "../domain/ontology.ts"
import { modelPage } from "../domain/model-page.ts"
import { readings } from "../domain/readings.ts"
import { interpretationRows } from "../domain/interpretation.ts"
import { nativeRows } from "../domain/native.ts"
import { measureNearName } from "../domain/measure.ts"
import { runResolution } from "../domain/resolution/run.ts"
import { applyVerdictLedger, afterLedgerCounts, labelCounts } from "../domain/laws.ts"
import { Vault, project } from "../domain/vault.ts"
import { unrecognizedFindings, EMPTY_REASON } from "../domain/questions.ts"
import type { Row } from "../domain/rows.ts"
import { parseCsvRows } from "../platform/csv.ts"
import { KolofonPaths, type KolofonPathsShape } from "../platform/paths.ts"
import { Relate, type RelateShape, RelateError } from "../platform/relate.ts"
import { Reader } from "../platform/read-run.ts"
import {
  loadCacheLines,
  loadColophonCache,
  loadManifest,
  loadSchema,
  loadTables,
  type LoadCacheR,
  type LoadManifestE,
  type LoadSchemaE,
  type LoadTablesR
} from "./loaders.ts"
import { digestOf } from "./store-queries.ts"
import { parseActsDoc, parseQueryRecord, type ActsDoc } from "./query-book.ts"
import { checkCommand } from "./check.ts"
import { article } from "./article-bake.ts"

// the query book's records live in ./query-book.ts now; the article's
// bake imports them from here, so they re-export
export { parseActsDoc, parseQueryRecord, type ActsDoc, type QueryRecord } from "./query-book.ts"

const VERSION = "0.2.0"

/** The relate binary's own answer. A missing binary is a fact, not a crash. */
const relateVersion = Effect.gen(function*() {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
  const out = yield* spawner
    .string(ChildProcess.make("relate", ["--version"]))
    .pipe(Effect.catch(() => Effect.succeed("")))
  const first = out.split("\n").find((line) => line.trim().length > 0) ?? ""
  return first.trim()
})

const readingsRows: Effect.Effect<Array<Row>, LoadSchemaE, LoadCacheR | LoadTablesR> =
  Effect.gen(function*() {
    const loaded = yield* loadCacheLines
    const tables = yield* loadTables
    const shelfmarks = new Set<string>(
      tables.bl_record
        .map((r) => r["shelfmark"] ?? "")
        .filter((s) => s.length > 0)
    )
    const { rows } = readings(loaded.lines, loaded.schema, shelfmarks)
    return rows
  })

const nativeRowsOf: Effect.Effect<Array<Row>, LoadManifestE, LoadTablesR> =
  Effect.gen(function*() {
    const tables = yield* loadTables
    const manifest = yield* loadManifest
    return nativeRows(tables, manifest)
  })

type LoadOntologyR = FileSystem.FileSystem | KolofonPaths
type LoadOntologyE = RelateError | PlatformError

/** ontology.yaml parsed once: the document, its meaning, its refusals. */
const loadOntology: Effect.Effect<ParsedOntology, LoadOntologyE, LoadOntologyR> =
  Effect.gen(function*() {
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const bytes = yield* fs.readFile(paths.ontology)
    const { parsed, failures } = parseOntology(new TextDecoder().decode(bytes))
    if (parsed === undefined || failures.length > 0) {
      for (const f of failures) yield* Console.error(`FAIL: ${f}`)
      return yield* new RelateError({
        message: `${paths.ontology} refused: ${failures.length} failures`
      })
    }
    return parsed
  })

const installOntology = (
  relate: RelateShape,
  store: string,
  parsed: ParsedOntology
): Effect.Effect<number, RelateError> =>
  Effect.gen(function*() {
    const literal = cypherStringLiteral(JSON.stringify(parsed.raw))
    yield* relate.writeEnvelope(store, `CALL db.ontology.set('${literal}');`)
    const applied = yield* relate.writeEnvelope(
      store,
      "CALL db.ontology.apply() YIELD ontology, constraintsCreated, " +
        "constraintsDropped, skipped " +
        "RETURN constraintsCreated AS created, constraintsDropped AS dropped;"
    )
    const row = applied.rows[0]
    const created = row !== undefined && typeof row["created"] === "number"
      ? row["created"]
      : -1
    const dropped = row !== undefined && typeof row["dropped"] === "number"
      ? row["dropped"]
      : -1
    if (created <= 0) {
      return yield* new RelateError({
        message: `db.ontology.apply created ${created} constraints; the model did not apply`
      })
    }
    yield* Console.log(
      `model: db.ontology.set ok; db.ontology.apply created ${created} constraints, dropped ${dropped}`
    )
    return created
  })

/** The store's node counts, one envelope read. */
const storeNodeCounts = (
  relate: RelateShape,
  store: string
): Effect.Effect<Record<string, number>, RelateError> =>
  Effect.map(
    relate.queryEnvelope(
      store,
      "MATCH (n) RETURN labels(n)[0] AS label, count(n) AS c"
    ),
    (env) => {
      const out: Record<string, number> = {}
      for (const row of env.rows) {
        const label = row["label"]
        const c = row["c"]
        if (typeof label === "string" && typeof c === "number") out[label] = c
      }
      return out
    }
  )

/** Print many lines without one Console.log call each. */
const printLines = (lines: ReadonlyArray<string>): Effect.Effect<void> =>
  Effect.gen(function*() {
    for (let i = 0; i < lines.length; i += 500) {
      yield* Console.log(lines.slice(i, i + 500).join("\n"))
    }
  })

// --- commands ---------------------------------------------------------------

const version = Command.make(
  "version",
  { json: Flag.optional(Flag.Boolean("json")) },
  ({ json }) =>
    Effect.gen(function*() {
      const relate = yield* relateVersion
      const answer = {
        kolofon: VERSION,
        relate: relate || "not found on PATH",
        pinned: {
          relate: pins.relate.version,
          effect: pins.effect.version,
          node: pins.node.version
        }
      }
      if (Option.getOrElse(json, () => false)) {
        yield* Console.log(JSON.stringify(answer))
      } else {
        yield* Console.log(`kolofon ${answer.kolofon}`)
        yield* Console.log(`relate   ${answer.relate}`)
        yield* Console.log(
          `pins     relate ${answer.pinned.relate}, effect ${answer.pinned.effect}, node ${answer.pinned.node}`
        )
      }
    })
).pipe(Command.withDescription("The versions this build runs against"))

const schema = Command.make("schema", {}, () =>
  Effect.gen(function*() {
    const loaded = yield* loadSchema
    yield* Console.log(`schema ${loaded.hash}`)
    for (const c of loaded.schema.classes) {
      const fields = c.fields.map((f) => f.name).sort(cmpStr).join(", ")
      yield* Console.log(`  ${c.name}: ${c.recordField} per ${c.grain} (${fields})`)
    }
  })
).pipe(Command.withDescription("Print the schema hash and the classes it holds"))

const rows = Command.make(
  "rows",
  { kind: Flag.Literals("kind", ["readings", "native"]) },
  ({ kind }) =>
    Effect.gen(function*() {
      const lines = kind === "readings"
        ? (yield* readingsRows).map(canonicalJson)
        : (yield* nativeRowsOf).map(canonicalJson)
      yield* printLines(lines)
    })
).pipe(Command.withDescription("The relation rows as canonical JSON lines (the parity oracle)"))

const read = Command.make(
  "read",
  {
    only: Flag.optional(Flag.String("only")),
    limit: Flag.optional(Flag.String("limit")),
    url: Flag.optional(Flag.String("url")),
    workers: Flag.optional(Flag.String("workers")),
    schema: Flag.optional(Flag.Literals("schema", ["library", "colophon"]))
  },
  ({ limit, only, url, workers, schema }) =>
    Effect.gen(function*() {
      const reader = yield* Reader
      const parseNum = (v: Option.Option<string>): number | undefined => {
        const raw = Option.getOrUndefined(v)
        if (raw === undefined) return undefined
        const n = Number(raw)
        return Number.isFinite(n) ? n : undefined
      }
      const which = Option.getOrElse(schema, () => "library") as "library" | "colophon"
      const summary = yield* reader.readAll({
        only: Option.getOrUndefined(only),
        limit: parseNum(limit),
        url: Option.getOrUndefined(url),
        workers: parseNum(workers),
        which,
        onPlan: (plan) =>
          Console.log(
            `read (${which}): schema ${plan.schema}, ${plan.todo} states to read, ${plan.cached} cached`
          )
      })
      yield* Console.log(
        `read (${which}): ${summary.ok} ok, ${summary.fail} failed; cache ${summary.schemaHash}.jsonl`
      )
    })
).pipe(Command.withDescription(
  "Read the prose fields (library) or the DREAMSEA colophons (colophon); needs OPENROUTER_API_KEY"
))

const build = Command.make("build", {}, () =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths

    // rows: layer 0 and layer 1 from the tables; layer 2 from the
    // read cache by rule B and the six patterns; the resolution
    // layer reads the graph and writes leads beside the strings.
    const vault = new Vault()
    const nat = yield* nativeRowsOf
    for (const r of nat) vault.add(r)
    const loaded = yield* loadCacheLines
    const tables = yield* loadTables
    // the stretch's read round (kolofon/004 D16): the colophon cache,
    // when a read has run, enters layer 2 beside the Library's
    const colophon = yield* loadColophonCache
    const inter = interpretationRows(
      loaded.lines,
      loaded.schema,
      tables.bl_record,
      tables.dreamsea_detail,
      colophon
    )
    for (const r of inter.rows) vault.add(r)
    // law 5's snapshot: the labels before the resolution layer runs,
    // recorded in the manifest so the check audits the built store
    // against it (F2: the law audits the artifact, not a re-run)
    const labelsBeforeResolution = labelCounts(vault)
    const blByRef = new Map(tables.bl_record.map((r) => [(r["reference"] ?? "").trim(), r]))
    const textOf = (record: string, field: string): string | undefined => {
      if (!record.startsWith("british-library:")) return undefined
      const r = blByRef.get(record.slice("british-library:".length))
      return r === undefined ? undefined : (r[field] ?? "")
    }
    const resolution = runResolution(vault, inter.stats, textOf)
    // the ledger of verdicts (step 1.9): a reject suppresses the lead
    // of that pair from that heuristic; an accept marks it decided.
    // The verdict rides the report, never the store, and the build
    // never edits the resolution layer's own evidence (F1): the report
    // keeps both numbers — `leads`, what the layer wrote, and
    // `leads_after_ledger`, what stands after the verdicts.
    const verdicts = yield* loadVerdicts(fs, paths)
    const verdictOf = new Map<string, string>()
    for (const v of verdicts) verdictOf.set(`${v.pair}\u0000${v.heuristic}`, v.verdict)
    const ledger = applyVerdictLedger(resolution.rows, verdictOf)
    const accepted = ledger.accepted
    const suppressed = ledger.suppressed
    const afterLedger = afterLedgerCounts(resolution.report.heuristics, ledger.rejectedByHeuristic)
    const reportJson = resolution.report.json as Record<string, Json> & {
      ledger?: Array<Record<string, Json>>
    }
    const reportHeuristics = reportJson["heuristics"]
    if (
      reportHeuristics !== null && typeof reportHeuristics === "object" &&
      !Array.isArray(reportHeuristics)
    ) {
      for (const [h, entry] of Object.entries(reportHeuristics as Record<string, Json>)) {
        if (entry !== null && typeof entry === "object" && !Array.isArray(entry)) {
          ;(entry as Record<string, Json>)["leads_after_ledger"] = afterLedger[h] ?? 0
        }
      }
    }
    if (verdicts.length > 0) {
      reportJson["verdicts"] = {
        accepted: accepted.length,
        rejected: suppressed.length,
        pairs: [...accepted, ...suppressed]
      }
      for (const entry of reportJson["ledger"] ?? []) {
        const v = verdictOf.get(
          `${String(entry["pair"] ?? "")}\u0000${String(entry["heuristic"] ?? "")}`
        )
        if (v === "accept") entry["verdict"] = "accepted (decided)"
        if (v === "reject") entry["verdict"] = "rejected (suppressed)"
      }
    }
    // the stretch's measurement (kolofon/004 phase 5 S2): the near name
    // on the columns of DREAMSEA and on the labels of Wikidata, the way
    // checkpoint 04 measures it. It writes no row: the store's counts
    // and the laws do not see it.
    reportJson["measurement"] = measureNearName(
      tables.dreamsea_detail,
      tables.wikidata_palmleaf
    ) as unknown as Json
    for (const r of ledger.kept) vault.add(r)
    const projection = project(vault)

    // data/import/csv/ — the projection's CSVs, not committed
    if (yield* fs.exists(paths.import)) {
      yield* fs.remove(paths.import, { recursive: true })
    }
    yield* fs.makeDirectory(`${paths.import}/csv`, { recursive: true })
    const nodeArgs: Array<string> = []
    for (const f of projection.nodeFiles) {
      yield* fs.writeFileString(`${paths.import}/csv/${f.file}.nodes.csv`, f.text)
      nodeArgs.push("--nodes", `${f.label}=${paths.import}/csv/${f.file}.nodes.csv`)
    }
    const relArgs: Array<string> = []
    for (const f of projection.relFiles) {
      // one file per (type, from, to); a type with two shapes, as
      // READ_FROM has, takes the flag once per file
      yield* fs.writeFileString(`${paths.import}/csv/${f.file}.rels.csv`, f.text)
      relArgs.push("--relationships", `${f.label}=${paths.import}/csv/${f.file}.rels.csv`)
    }

    const nodesTotal = Object.values(projection.nodeCounts).reduce((a, b) => a + b, 0)
    const edgesTotal = Object.values(projection.edgeCounts).reduce((a, b) => a + b, 0)
    yield* Console.log(
      `project: ${nodesTotal} nodes (${fmtCounts(projection.nodeCounts)})`
    )
    yield* Console.log(
      `project: ${edgesTotal} edges (${fmtCounts(projection.edgeCounts)})`
    )
    yield* Console.log(
      `layer 2: ${inter.stats.mentions} mentions, ${inter.stats.interpretations} interpretations ` +
        `(${fmtCounts(inter.stats.bySource)}); resolution: ${fmtCounts(resolution.report.heuristics)}`
    )
    if (verdicts.length > 0) {
      yield* Console.log(
        `verdicts: ${accepted.length} accepted, ${suppressed.length} suppressed ` +
          `(data/decisions/verdicts.csv)`
      )
      for (const s of suppressed) yield* Console.log(`  suppressed: ${s}`)
    }

    // the import target must not exist
    if (yield* fs.exists(paths.store)) yield* fs.remove(paths.store)
    const report = yield* relate.importStore(paths.store, nodeArgs, relArgs)

    const ok = sameCounts(report.nodes_by_label, projection.nodeCounts) &&
      sameCounts(report.relationships_by_type, projection.edgeCounts)
    yield* Console.log(
      `project: import agrees with the rows: ${ok}, rejected rows: ${report.rejected_total}`
    )

    if (!ok) {
      return yield* new RelateError({
        message: "project: the store's counts disagree with the rows"
      })
    }

    // the digest the build wrote, recorded for law 9: the check
    // recomputes the store's digest and compares. The ontology step
    // below touches no node or relation, so the digest holds.
    const written = yield* digestOf(relate, paths.store)

    // the manifest records what the store must hold; check makes it prove it
    const manifest: Json = {
      nodes: projection.nodeCounts,
      edges: projection.edgeCounts,
      heuristics: afterLedger,
      labels_before_resolution: labelsBeforeResolution,
      digest: written.hash,
      rows: written.count,
      store: "kolofon.rl"
    }
    yield* fs.writeFileString(
      `${paths.data}/store-manifest.json`,
      sortedJson(manifest) + "\n"
    )
    // the resolution report: per heuristic what it resolved, what it
    // refused and why, its parameters, and the ledger pairs (step 1.9)
    yield* fs.makeDirectory(`${paths.data}/resolution`, { recursive: true })
    yield* fs.writeFileString(
      `${paths.data}/resolution/report.json`,
      sortedJson(resolution.report.json) + "\n"
    )

    // the store carries the model: set the document, apply it as the
    // graph type; the writable runs checkpoint on exit, so the bundle
    // carries both. A refusal is a loud failure.
    const parsed = yield* loadOntology
    yield* installOntology(relate, paths.store, parsed)

    // the generated model page, from the document and the store's counts
    const counts = yield* storeNodeCounts(relate, paths.store)
    yield* fs.writeFileString(paths.modelDoc, modelPage(parsed.doc, counts))
    yield* Console.log(`model: wrote ${paths.modelDoc}`)
  })
).pipe(Command.withDescription(
  "Rebuild kolofon.rl from data/ (layers 0 to 2, the resolution layer, the declared model)"
))

const model = Command.make("model", {}, () =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const parsed = yield* loadOntology
    const counts = yield* storeNodeCounts(relate, paths.store)
    yield* fs.writeFileString(paths.modelDoc, modelPage(parsed.doc, counts))
    yield* Console.log(`model: wrote ${paths.modelDoc} from ${paths.ontology}`)
  })
).pipe(Command.withDescription("Write docs/model.md from ontology.yaml and the store's counts"))

const fmtCounts = (counts: Record<string, number>): string =>
  Object.keys(counts).sort(cmpStr).map((k) => `${k}: ${counts[k]}`).join(", ")

const sameCounts = (
  store: Record<string, number>,
  expected: Record<string, number>
): boolean => {
  const a = Object.keys(store).sort(cmpStr)
  const b = Object.keys(expected).sort(cmpStr)
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return false
    if (store[a[i]!] !== expected[a[i]!]) return false
  }
  return true
}

/** json.dumps(obj, ensure_ascii=False, indent=1, sort_keys=True). */
export const sortedJson = (value: Json): string => {
  const sortKeys = (v: Json): Json => {
    if (Array.isArray(v)) return v.map(sortKeys)
    if (v !== null && typeof v === "object") {
      const out: Record<string, Json> = {}
      for (const k of Object.keys(v).sort(cmpStr)) out[k] = sortKeys(v[k]!)
      return out
    }
    return v
  }
  return JSON.stringify(sortKeys(value), null, 1)
}

const digest = Command.make("digest", {}, () =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const paths = yield* KolofonPaths
    const d = yield* digestOf(relate, paths.store)
    yield* Console.log(`digest ${d.hash}`)
    yield* Console.log(`rows ${d.count}`)
  })
).pipe(Command.withDescription("Hash the store's engine text; prints how many rows it hashed"))




// --- the ledger of verdicts ---------------------------------------------------

const VERDICT_COLUMNS = ["pair", "heuristic", "verdict", "by", "date"] as const

interface Verdict {
  readonly pair: string
  readonly heuristic: string
  readonly verdict: "accept" | "reject"
  readonly by: string
  readonly date: string
}

/**
 * data/decisions/verdicts.csv, step 1.9: a reject suppresses a lead of
 * that pair from that heuristic; an accept marks it decided. The file
 * starts empty apart from its header; any row on it is deliberate, so
 * a row that does not carry its columns is a loud refusal.
 */
const loadVerdicts = (
  fs: FileSystem.FileSystem,
  paths: KolofonPathsShape
): Effect.Effect<Array<Verdict>, RelateError | PlatformError> =>
  Effect.gen(function*() {
    const file = `${paths.decisions}/verdicts.csv`
    if (!(yield* fs.exists(file))) return []
    const rows = parseCsvRows(new TextDecoder().decode(yield* fs.readFile(file)))
    if (rows.length === 0) return []
    const header = Object.keys(rows[0]!)
    for (const c of VERDICT_COLUMNS) {
      if (!header.includes(c)) {
        return yield* new RelateError({
          message: `verdicts.csv: the header lacks the ${c} column`
        })
      }
    }
    const out: Array<Verdict> = []
    for (const [i, r] of rows.entries()) {
      const where = `verdicts.csv row ${i + 2}`
      const verdict = (r["verdict"] ?? "").trim()
      if (verdict !== "accept" && verdict !== "reject") {
        return yield* new RelateError({
          message: `${where}: the verdict must be accept or reject, got "${verdict}"`
        })
      }
      const pair = (r["pair"] ?? "").trim()
      const heuristic = (r["heuristic"] ?? "").trim()
      if (pair === "" || heuristic === "") {
        return yield* new RelateError({
          message: `${where}: pair and heuristic are required`
        })
      }
      out.push({
        pair,
        heuristic,
        verdict,
        by: (r["by"] ?? "").trim(),
        date: (r["date"] ?? "").trim()
      })
    }
    return out
  })

// --- the query book ---------------------------------------------------------

type QuestionStatus = "ok" | "empty" | "lint-failed" | "error"

interface QuestionOutcome {
  readonly name: string
  readonly id: string
  readonly question: string
  readonly shape: string
  readonly status: QuestionStatus
  readonly rows: number
  readonly reason?: string | undefined
  readonly elapsedMs?: number | undefined
}

interface QuestionServices {
  readonly relate: RelateShape
  readonly fs: FileSystem.FileSystem
  readonly paths: KolofonPathsShape
  readonly path: Path.Path
  readonly vocab: ModelVocabulary
}

/** The findings in the engine's own words, as JSON for the result file. */
export const findingsJson = (plan: {
  readonly notifications?: ReadonlyArray<{
    readonly code?: string
    readonly severity?: string
    readonly category?: string
    readonly title?: string
    readonly description?: string
  }>
}): Array<Json> => {
  const out: Array<Json> = []
  for (const n of plan.notifications ?? []) {
    out.push({
      code: n.code ?? "",
      severity: n.severity ?? "",
      category: n.category ?? "",
      title: n.title ?? "",
      description: n.description ?? ""
    })
  }
  return out
}

const errText = (e: unknown): string =>
  typeof e === "object" && e !== null && "message" in e &&
    typeof (e as { message: unknown }).message === "string"
    ? (e as { message: string }).message
    : String(e)

/** The shapes the query book declares. */
// --- the lint against the declared model -----------------------------------

export interface ModelVocabulary {
  readonly labels: ReadonlySet<string>
  readonly types: ReadonlySet<string>
  readonly propertyKeys: ReadonlySet<string>
}

const modelVocabulary = (doc: OntologyDoc): ModelVocabulary => {
  const labels = new Set<string>()
  const types = new Set<string>()
  const propertyKeys = new Set<string>()
  for (const n of Object.values(doc.nodes)) {
    labels.add(n.label)
    for (const k of Object.keys(n.properties)) propertyKeys.add(k)
  }
  for (const r of Object.values(doc.relationships)) {
    types.add(r.type)
    for (const k of Object.keys(r.properties)) propertyKeys.add(k)
  }
  return { labels, types, propertyKeys }
}

/** The declared model's vocabulary, loaded once per command. */
const queryVocabulary: Effect.Effect<ModelVocabulary, LoadOntologyE, LoadOntologyR> =
  Effect.map(loadOntology, (parsed) => modelVocabulary(parsed.doc))

/**
 * The static lint: every label, relation type, property key and param
 * the statement names must be one the declared model holds. Strings
 * are stripped first, so a literal never counts. The engine's own
 * UNRECOGNIZED findings stay the second half of the lint.
 */
export const modelLintFindings = (
  statement: string,
  params: Record<string, string>,
  vocab: ModelVocabulary
): Array<string> => {
  const failures: Array<string> = []
  const bare = statement
    .replace(/'(?:[^'\\]|\\.)*'/g, " ")
    .replace(/"(?:[^"\\]|\\.)*"/g, " ")
  for (const m of bare.matchAll(/(?:\||:)([A-Za-z][A-Za-z0-9_]*)/g)) {
    const tok = m[1]!
    if (/^[A-Z][A-Z0-9_]*$/.test(tok)) {
      if (!vocab.types.has(tok)) failures.push(`the model does not declare the relationship type :${tok}`)
    } else if (!vocab.labels.has(tok)) {
      failures.push(`the model does not declare the label :${tok}`)
    }
  }
  for (const m of bare.matchAll(/([A-Za-z_][A-Za-z0-9_]*)\.([A-Za-z_][A-Za-z0-9_]*)/g)) {
    const key = m[2]!
    if (!vocab.propertyKeys.has(key)) {
      failures.push(`the model does not declare the property key ${m[1]}.${key}`)
    }
  }
  for (const m of bare.matchAll(/\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*:/g)) {
    const key = m[1]!
    if (!vocab.propertyKeys.has(key)) {
      failures.push(`the model does not declare the property key {${key}: …}`)
    }
  }
  for (const m of statement.matchAll(/\$([A-Za-z_][A-Za-z0-9_]*)/g)) {
    if (params[m[1]!] === undefined) failures.push(`$${m[1]} is not a param of this query`)
  }
  return failures
}

/**
 * One named query: parse the typed record, lint it twice — the model
 * first, then the engine's own EXPLAIN — refuse it when either names
 * something the store does not declare, run it, and write the answer:
 * rows, or the reason there are none. A query whose source is the
 * resolution report reads that file instead of the store. Never
 * fails: a failure is a written result with its reason.
 */
const runQuestion = (
  svc: QuestionServices,
  file: string
): Effect.Effect<QuestionOutcome> =>
  Effect.gen(function*() {
    const base = svc.path.basename(file)
    const out = svc.path.join(
      svc.paths.results,
      `${base.replace(/\.cypher$/, "")}.json`
    )
    const put = (result: Json): Effect.Effect<void> =>
      Effect.gen(function*() {
        yield* svc.fs.makeDirectory(svc.paths.results, { recursive: true })
        yield* svc.fs.writeFileString(out, sortedJson(result) + "\n")
      }).pipe(Effect.catch(() => Effect.void))
    const recordFail = (
      reason: string,
      status: QuestionStatus
    ): Effect.Effect<QuestionOutcome> =>
      Effect.gen(function*() {
        yield* put({
          query: base,
          status,
          reason,
          lint: { ok: false, findings: [] },
          columns: [],
          rowCount: 0,
          rows: []
        })
        yield* Console.log(`query: ${base} ${status.toUpperCase()} — ${reason}`)
        return { name: base, id: base.split("-")[0]!, question: "", shape: "", status, rows: 0, reason }
      })
    return yield* Effect.gen(function*() {
      const text = yield* svc.fs.readFileString(file)
      const { record, failures: parseFailures } = parseQueryRecord(base, text)
      if (record === undefined) {
        return yield* recordFail(`the record refused: ${parseFailures.join("; ")}`, "error")
      }
      const header: Record<string, Json> = {
        id: record.id,
        act: record.act,
        question: record.question,
        shape: record.shape,
        params: record.params,
        statement: record.statement
      }
      if (record.rule !== undefined) header["rule"] = record.rule
      if (record.expectation !== undefined) header["expectation"] = record.expectation
      if (record.source !== undefined) header["source"] = record.source

      // the resolution report is the source: the rows come from
      // data/resolution/report.json, not from the store
      if (record.source === "resolution-report") {
        const report = parseJson(yield* svc.fs.readFileString(`${svc.paths.data}/resolution/report.json`))
        const refused: Array<Json> = []
        const heuristics = report !== null && typeof report === "object" && !Array.isArray(report)
          ? (report as Record<string, Json>)["heuristics"]
          : undefined
        const near = heuristics !== null && typeof heuristics === "object" && !Array.isArray(heuristics)
          ? (heuristics as Record<string, Json>)["near_name"]
          : undefined
        const rawRefused = near !== null && typeof near === "object" && !Array.isArray(near)
          ? (near as Record<string, Json>)["refused"]
          : undefined
        if (Array.isArray(rawRefused)) {
          for (const e of rawRefused) {
            if (e === null || typeof e !== "object" || Array.isArray(e)) continue
            const o = e as Record<string, Json>
            const hub = typeof o["hub"] === "string" ? o["hub"] : ""
            if (record.params["hub"] !== undefined && hub !== record.params["hub"]) continue
            refused.push({ hub, value: o["value"] ?? null, reason: o["reason"] ?? null })
          }
        }
        const empty = refused.length === 0
        yield* put({
          ...header,
          status: empty ? "empty" : "ok",
          ...(empty ? { reason: record.reason ?? EMPTY_REASON } : {}),
          lint: {
            ok: true,
            findings: [],
            note: "no statement: the rows come from data/resolution/report.json"
          },
          columns: ["hub", "value", "reason"],
          rowCount: refused.length,
          rows: refused
        })
        yield* Console.log(
          `query: ${base} ${record.id} ${empty ? "0 rows, reason written" : `${refused.length} rows`} (resolution report)`
        )
        return {
          name: base,
          id: record.id,
          question: record.question,
          shape: record.shape,
          status: empty ? ("empty" as const) : ("ok" as const),
          rows: refused.length,
          ...(empty ? { reason: record.reason ?? EMPTY_REASON } : {})
        }
      }

      // the lint: the declared model first, then the engine's own
      const modelFindings = modelLintFindings(record.statement, record.params, svc.vocab)
      if (modelFindings.length > 0) {
        const reason = `the model refused: ${modelFindings.join("; ")}`
        yield* put({
          ...header,
          status: "lint-failed",
          reason,
          lint: { ok: false, findings: modelFindings.map((f) => ({ description: f })) },
          columns: [],
          rowCount: 0,
          rows: []
        })
        yield* Console.log(
          `query: ${base} LINT REFUSED (${modelFindings.length} model findings), 0 rows`
        )
        return {
          name: base,
          id: record.id,
          question: record.question,
          shape: record.shape,
          status: "lint-failed" as const,
          rows: 0,
          reason
        }
      }
      const plan = yield* svc.relate.explainEnvelope(svc.paths.store, record.statement)
      const findings = unrecognizedFindings(findingsJson(plan))
      if (findings.length > 0) {
        const reason = findings
          .map((f) => `${f.title} — ${f.description}`)
          .join("; ")
        yield* put({
          ...header,
          status: "lint-failed",
          reason,
          lint: { ok: false, findings: findingsJson(plan) },
          columns: [],
          rowCount: 0,
          rows: []
        })
        yield* Console.log(
          `query: ${base} LINT REFUSED (${findings.length} findings), 0 rows`
        )
        return {
          name: base,
          id: record.id,
          question: record.question,
          shape: record.shape,
          status: "lint-failed" as const,
          rows: 0,
          reason
        }
      }
      const env = yield* svc.relate.queryEnvelope(svc.paths.store, record.statement)
      const elapsed = env.timings?.elapsed_ms
      const empty = env.rows.length === 0
      yield* put({
        ...header,
        status: empty ? "empty" : "ok",
        ...(empty ? { reason: record.reason ?? EMPTY_REASON } : {}),
        lint: { ok: true, findings: [] },
        columns: env.columns as unknown as Json,
        rowCount: env.rows.length,
        rows: env.rows as unknown as Json
      })
      const ms = elapsed === undefined ? "?" : `${Math.round(elapsed)} ms`
      yield* Console.log(
        `query: ${base} ${record.id} ${empty ? "0 rows, reason written" : `${env.rows.length} rows`}, ${ms}`
      )
      return {
        name: base,
        id: record.id,
        question: record.question,
        shape: record.shape,
        status: empty ? ("empty" as const) : ("ok" as const),
        rows: env.rows.length,
        ...(empty ? { reason: record.reason ?? EMPTY_REASON } : {}),
        elapsedMs: elapsed
      }
    }).pipe(Effect.catch((e) =>
      Effect.gen(function*() {
        const reason = `the runner failed: ${errText(e)}`
        return yield* recordFail(reason, "error")
      })
    ))
  })

const query = Command.make(
  "query",
  {
    file: Argument.optional(Argument.String("file")),
    all: Flag.optional(Flag.Boolean("all"))
  },
  ({ file, all }) =>
    Effect.gen(function*() {
      const relate = yield* Relate
      yield* relate.assertVersion
      const fs = yield* FileSystem.FileSystem
      const paths = yield* KolofonPaths
      const path = yield* Path.Path
      const svc: QuestionServices = { relate, fs, paths, path, vocab: yield* queryVocabulary }

      if (Option.getOrElse(all, () => false)) {
        const names = (yield* fs.readDirectory(paths.queries))
          .filter((n) => /^[QN]\d{2}-[a-z0-9-]+\.cypher$/.test(n))
          .sort(cmpStr)
          .map((n) => path.join(paths.queries, n))
        if (names.length === 0) {
          return yield* new RelateError({
            message: "query: no Q*.cypher or N*.cypher files under queries/"
          })
        }
        const outcomes: Array<QuestionOutcome> = []
        for (const f of names) outcomes.push(yield* runQuestion(svc, f))
        const count = (s: QuestionStatus): number =>
          outcomes.filter((o) => o.status === s).length
        yield* Console.log(
          `query: ${names.length} named queries — ${count("ok")} ok, ` +
            `${count("empty")} empty, ${count("lint-failed")} lint-refused, ` +
            `${count("error")} error; results in ${paths.results}`
        )
        if (count("lint-failed") + count("error") > 0) {
          return yield* new RelateError({
            message: `query: ${count("lint-failed") + count("error")} queries did not run`
          })
        }
        return
      }

      let p: string = Option.getOrElse(file, () => "")
      if (p === "") {
        return yield* new RelateError({
          message: "query: give a question file, or --all for every question"
        })
      }
      if (!path.isAbsolute(p)) {
        const candidate = path.join(paths.queries, path.basename(p))
        if (yield* fs.exists(candidate)) p = candidate
      }
      if (!(yield* fs.exists(p))) {
        return yield* new RelateError({ message: `query: no file at ${p}` })
      }
      const outcome = yield* runQuestion(svc, p)
      yield* Console.log(
        `query: wrote ${path.join(
          paths.results,
          `${outcome.name.replace(/\.cypher$/, "")}.json`
        )}`
      )
    })
).pipe(Command.withDescription(
  "Run the questions with the lint: kolofon query Q01-citations, or --all"
))

// --- the outline --------------------------------------------------------------

const mdCell = (s: string): string => s.replace(/\|/g, "\\|").replace(/\r?\n/g, " ")

const statusOf = (o: QuestionOutcome | undefined): { readonly found: string; readonly status: string } => {
  if (o === undefined) return { found: "not run", status: "error" }
  switch (o.status) {
    case "ok":
      return { found: `${o.rows} rows`, status: o.rows > 0 ? "hit" : "empty" }
    case "empty":
      return { found: `0 rows — ${o.reason ?? "no reason carried"}`, status: "empty" }
    case "lint-failed":
      return { found: o.reason ?? "the lint refused the statement", status: "refused" }
    case "error":
      return { found: o.reason ?? "the runner failed", status: "error" }
  }
}

/** docs/outline-check.md: which act asks which query, and what the
 *  store answered; the flags name the asks the book does not hold. */
const renderOutline = (
  acts: ActsDoc,
  digest: { readonly hash: string; readonly rows: number },
  book: ReadonlyMap<string, string>,
  outcomes: ReadonlyMap<string, QuestionOutcome>
): string => {
  const lines: Array<string> = []
  lines.push("# Outline check — the acts against the query book")
  lines.push("")
  lines.push("Generated by `kolofon outline` from `analysis/acts.yaml`.")
  if (acts.source.length > 0) lines.push(`Source: ${acts.source}`)
  lines.push("")
  lines.push(
    `Store: digest \`${digest.hash}\` over ${digest.rows} rows. ` +
      "Read-only: the check wrote nothing into the store."
  )
  lines.push("")
  lines.push(
    `The book holds ${book.size} named queries; the acts ask them in this order.`
  )
  lines.push("")
  const flags: Array<string> = []
  const zeroRows: Array<string> = []
  let hit = 0
  let empty = 0
  let refused = 0
  let error = 0
  let asked = 0
  const seen = new Set<string>()
  for (const mv of acts.movements) {
    lines.push(`## ${mv.id}. ${mv.title}`)
    lines.push("")
    for (const a of mv.acts) {
      lines.push(`### Act ${a.act} — ${a.title}`)
      lines.push("")
      lines.push("| query | question | shape | what the store answers | status |")
      lines.push("| --- | --- | --- | --- | --- |")
      for (const q of a.queries) {
        asked += 1
        seen.add(q)
        const file = book.get(q)
        if (file === undefined) {
          flags.push(`act ${a.act} asks ${q} — the book does not hold it`)
          lines.push(`| ${q} | — | — | the book does not hold this query | not-in-the-book |`)
          continue
        }
        const o = outcomes.get(q)
        const s = statusOf(o)
        if (s.status === "hit") hit += 1
        else if (s.status === "empty") {
          empty += 1
          if (o?.reason === undefined || o.reason.length === 0) {
            flags.push(`${q} returned no rows and carries no reason`)
          }
          zeroRows.push(`${q} — ${o?.reason ?? "no reason carried"}`)
        } else if (s.status === "refused") refused += 1
        else error += 1
        lines.push(
          `| ${q} | ${mdCell(o?.question ?? "")} | ${o?.shape ?? ""} | ${mdCell(s.found)} | ${s.status} |`
        )
      }
      lines.push("")
    }
  }
  const aw = acts.afterword
  lines.push(`## Afterword${aw?.title ? ` — ${aw.title}` : ""}`)
  lines.push("")
  const awQueries = aw?.queries ?? []
  if (awQueries.length === 0) {
    lines.push("No queries of its own: the afterword is baked from the acts.")
  } else {
    for (const q of awQueries) {
      asked += 1
      seen.add(q)
      const file = book.get(q)
      if (file === undefined) {
        flags.push(`the afterword asks ${q} — the book does not hold it`)
        lines.push(`- ${q} — the book does not hold this query`)
        continue
      }
      const o = outcomes.get(q)
      const s = statusOf(o)
      if (s.status === "hit") hit += 1
      else if (s.status === "empty") empty += 1
      else if (s.status === "refused") refused += 1
      else error += 1
      lines.push(`- ${q} — ${mdCell(s.found)} (${s.status})`)
    }
  }
  lines.push("")
  for (const id of book.keys()) {
    if (!seen.has(id)) flags.push(`${id} is in the book and no act asks it`)
  }
  lines.push("## Flags")
  lines.push("")
  if (flags.length === 0) lines.push("None: every act asks what the book holds, and the book holds what the acts ask.")
  else for (const f of flags) lines.push(`- ${f}`)
  lines.push("")
  lines.push("## Zero rows, with their reasons")
  lines.push("")
  if (zeroRows.length === 0) lines.push("None: every query returned rows.")
  else for (const z of zeroRows) lines.push(`- ${z}`)
  lines.push("")
  lines.push("## Summary")
  lines.push("")
  lines.push(`acts: ${acts.movements.reduce((n, mv) => n + mv.acts.length, 0)}`)
  lines.push(`movements: ${acts.movements.length}`)
  lines.push(`queries asked: ${asked} over ${seen.size} distinct`)
  lines.push(`hit: ${hit}`)
  lines.push(`empty: ${empty}`)
  lines.push(`refused: ${refused}`)
  lines.push(`error: ${error}`)
  lines.push(`flags: ${flags.length}`)
  lines.push("")
  return lines.join("\n")
}

const outline = Command.make("outline", {}, () =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const path = yield* Path.Path

    const actsText = yield* fs.readFileString(`${paths.analysis}/acts.yaml`)
    const parsed = parseActsDoc(actsText)
    if (parsed.doc === undefined || parsed.failures.length > 0) {
      for (const f of parsed.failures) yield* Console.error(`FAIL: ${f}`)
      return yield* new RelateError({
        message: `${paths.analysis}/acts.yaml refused: ${parsed.failures.length} failures`
      })
    }
    const acts = parsed.doc

    // the book: id -> file, from the records themselves
    const book = new Map<string, string>()
    const names = (yield* fs.readDirectory(paths.queries))
      .filter((n) => /^[QN]\d{2}-[a-z0-9-]+\.cypher$/.test(n))
      .sort(cmpStr)
    for (const n of names) {
      const text = yield* fs.readFileString(path.join(paths.queries, n))
      const { record } = parseQueryRecord(n, text)
      if (record !== undefined) book.set(record.id, n)
    }

    // the queries the acts ask, in order, once each
    const asked: Array<string> = []
    for (const mv of acts.movements) {
      for (const a of mv.acts) {
        for (const q of a.queries) {
          if (!asked.includes(q)) asked.push(q)
        }
      }
    }
    if (acts.afterword !== undefined) {
      for (const q of acts.afterword.queries ?? []) {
        if (!asked.includes(q)) asked.push(q)
      }
    }
    const svc: QuestionServices = { relate, fs, paths, path, vocab: yield* queryVocabulary }
    const outcomes = new Map<string, QuestionOutcome>()
    for (const id of asked) {
      const file = book.get(id)
      if (file === undefined) continue
      outcomes.set(id, yield* runQuestion(svc, path.join(paths.queries, file)))
    }

    const d = yield* digestOf(relate, paths.store)
    const md = renderOutline(acts, { hash: d.hash, rows: d.count }, book, outcomes)
    yield* fs.writeFileString(paths.outlineDoc, md + "\n")
    const summary = md.split("## Summary")[1] ?? ""
    for (const line of summary.split("\n").filter((l) => /^(acts|movements|queries asked|hit|empty|refused|error|flags):/.test(l))) {
      yield* Console.log(`outline: ${line.trim()}`)
    }
    yield* Console.log(`outline: wrote ${paths.outlineDoc}`)
    const flags = (summary.match(/^flags: (\d+)$/m) ?? [])[1]
    const refused = (summary.match(/^refused: (\d+)$/m) ?? [])[1]
    const error = (summary.match(/^error: (\d+)$/m) ?? [])[1]
    if (flags !== "0" || refused !== "0" || error !== "0") {
      return yield* new RelateError({
        message: `outline: ${flags} flags, ${refused} refused, ${error} error`
      })
    }
  })
).pipe(Command.withDescription(
  "Check the acts' named queries against the book and the store; writes docs/outline-check.md"
))

// --- the tree ---------------------------------------------------------------

// --- the tree ---------------------------------------------------------------

const kolofon = Command.make("kolofon").pipe(
  Command.withDescription(
    "Kolofon: five open manuscript datasets in one Relate store, with the evidence on every relation."
  ),
  Command.withSubcommands([
    version, schema, rows, read, build, model, checkCommand, digest, query, outline, article
  ])
)

const relateProvided = Relate.layer.pipe(Layer.provide(NodeServices.layer))

const fullLayer = Layer.mergeAll(
  NodeServices.layer,
  Digest.layerWebCrypto,
  FetchHttpClient.layer,
  KolofonPaths.layer,
  Reader.layer,
  relateProvided
)

const program = kolofon.pipe(
  Command.run({ version: VERSION }),
  Effect.provide(fullLayer),
  // The program's answer owns stdout; the log goes to stderr.
  Effect.provideService(Logger.LogToStderr, true)
)

NodeRuntime.runMain(program)
