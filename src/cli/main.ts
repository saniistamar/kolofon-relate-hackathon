/**
 * The command line. One Effect program, one tree of commands, each
 * command a pure domain call wrapped in the services it needs.
 *
 * stdout carries the program's own answer and nothing else: the
 * logger is turned to stderr so a machine can read stdout.
 *
 * Commands: version, schema, rows, read, build, model, check, digest,
 * query, outline. Every relate statement feeds on stdin and runs with
 * --read-only and --max-rows 0; the envelope's `truncated` flag is
 * checked. A named query is a typed record, linted twice before it
 * runs: the engine's own EXPLAIN refuses what the store does not know,
 * and the declared model refuses a label, a relation type, a property
 * key or a param the record did not declare. The build reads the
 * ledger of verdicts: a reject suppresses a lead, an accept marks it
 * decided. The build's ontology step is the one writable path.
 */

import { NodeRuntime, NodeServices } from "@effect/platform-node"
import { ChildProcess, ChildProcessSpawner } from "effect/process"
import { FetchHttpClient } from "effect/http"
import { Command, Flag, Argument } from "effect/cli"
import { FileSystem, Path } from "effect"
import { Console, Effect, Layer, Logger, Option } from "effect"
import { Digest } from "effect/crypto"
import { createHash } from "node:crypto"
import { pins } from "../domain/pins.ts"
import { parseSchema, type SchemaDef } from "../domain/schema.ts"
import { schemaHash } from "../domain/hash.ts"
import { canonicalJson, cmpStr, parseJson, type Json } from "../domain/json.ts"
import {
  parseOntology,
  ontologyFromJson,
  ontologyDiffs,
  nodeRowProblems,
  relRowProblems,
  cypherStringLiteral,
  type OntologyDoc,
  type ParsedOntology
} from "../domain/ontology.ts"
import { modelPage } from "../domain/model-page.ts"
import { readings, type CacheLine } from "../domain/readings.ts"
import { parseManifest, type Manifest } from "../domain/manifest.ts"
import { interpretationRows } from "../domain/interpretation.ts"
import { nativeRows, type Tables } from "../domain/native.ts"
import { runResolution } from "../domain/resolution/run.ts"
import { Vault, project } from "../domain/vault.ts"
import {
  parseQuestionFile,
  unrecognizedFindings,
  EMPTY_REASON
} from "../domain/questions.ts"
import type { Row } from "../domain/rows.ts"
import type { PlatformError } from "effect/PlatformError"
import { parseCsvRows } from "../platform/csv.ts"
import { parse as parseYaml } from "yaml"
import { KolofonPaths, type KolofonPathsShape } from "../platform/paths.ts"
import { Relate, type RelateShape, RelateError } from "../platform/relate.ts"
import { Reader } from "../platform/read-run.ts"
import { buildDiorama } from "../diorama/build.ts"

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

// --- shared loaders -------------------------------------------------------

type LoadSchemaR = FileSystem.FileSystem | KolofonPaths | Digest.Digest
type LoadSchemaE = RelateError | PlatformError

const loadSchema: Effect.Effect<LoadedSchema, LoadSchemaE, LoadSchemaR> = Effect.gen(
  function*() {
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const bytes = yield* fs.readFile(paths.schemaToml)
    const h = yield* schemaHash(bytes)
    const { schema, failures } = parseSchema(new TextDecoder().decode(bytes))
    if (failures.length > 0) {
      for (const f of failures) yield* Console.error(`FAIL: ${f}`)
      return yield* new RelateError({ message: "schema.toml refused" })
    }
    return { schema, hash: h }
  }
)

interface LoadedSchema {
  readonly schema: SchemaDef
  readonly hash: string
}

type LoadTablesR = FileSystem.FileSystem | KolofonPaths

const loadTables: Effect.Effect<Tables, PlatformError, LoadTablesR> =
  Effect.gen(function*() {
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const readTable = (name: string) =>
      Effect.gen(function*() {
        const bytes = yield* fs.readFile(`${paths.normalized}/${name}.csv`)
        return parseCsvRows(new TextDecoder().decode(bytes))
      })
    return {
      bl_record: yield* readTable("bl_record"),
      dreamsea_listing: yield* readTable("dreamsea_listing"),
      dreamsea_detail: yield* readTable("dreamsea_detail"),
      wikisource_index: yield* readTable("wikisource_index"),
      wikisource_leaf: yield* readTable("wikisource_leaf"),
      wikidata_palmleaf: yield* readTable("wikidata_palmleaf"),
      kb_place: yield* readTable("kb_place")
    }
  })

type LoadManifestE = PlatformError | RelateError

/** MANIFEST.json: the ten tables of layer 0, as they stand. */
const loadManifest: Effect.Effect<Manifest, LoadManifestE, LoadTablesR> =
  Effect.gen(function*() {
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const bytes = yield* fs.readFile(`${paths.normalized}/MANIFEST.json`)
    const { manifest, failures } = parseManifest(new TextDecoder().decode(bytes))
    if (manifest === undefined || failures.length > 0) {
      for (const f of failures) yield* Console.error(`FAIL: ${f}`)
      return yield* new RelateError({
        message: `MANIFEST.json refused: ${failures.length} failures`
      })
    }
    return manifest
  })

type LoadCacheR = FileSystem.FileSystem | KolofonPaths | Digest.Digest

const loadCacheLines: Effect.Effect<
  LoadedCache,
  LoadSchemaE,
  LoadCacheR
> = Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* KolofonPaths
  const loaded = yield* loadSchema
  const cacheFile = `${paths.calls}/${loaded.hash}.jsonl`
  const lines: Array<CacheLine> = []
  const exists = yield* fs.exists(cacheFile)
  if (exists) {
    const text = yield* fs.readFileString(cacheFile)
    for (const line of text.split("\n")) {
      if (line.trim().length === 0) continue
      const parsed = parseJson(line)
      if (parsed === undefined || typeof parsed !== "object" || parsed === null) continue
      const obj = parsed as Record<string, Json>
      const k = obj["key"]
      const req = obj["request"]
      if (typeof k !== "object" || k === null || Array.isArray(k)) continue
      if (typeof req !== "object" || req === null || Array.isArray(req)) continue
      const keyObj = k as Record<string, Json>
      const reqObj = req as Record<string, Json>
      const state = reqObj["state"]
      lines.push({
        key: {
          class: typeof keyObj["class"] === "string" ? keyObj["class"] : "",
          record: typeof keyObj["record"] === "string" ? keyObj["record"] : "",
          index: typeof keyObj["index"] === "number" ? keyObj["index"] : 0,
          state_hash: typeof keyObj["state_hash"] === "string" ? keyObj["state_hash"] : ""
        },
        request: { state: typeof state === "string" ? state : "" },
        status: typeof obj["status"] === "number" ? obj["status"] : 0,
        response: obj["response"] ?? null
      })
    }
  }
  return { schema: loaded.schema, hash: loaded.hash, lines, cacheFile }
})

interface LoadedCache {
  readonly schema: SchemaDef
  readonly hash: string
  readonly lines: Array<CacheLine>
  readonly cacheFile: string
}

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

const countFromEnvelope = (
  rows: ReadonlyArray<{ readonly [k: string]: Json }>
): number | undefined => {
  const first = rows[0]
  if (first === undefined) return undefined
  const v = first["c"]
  return typeof v === "number" ? v : undefined
}

const storeCount = (
  relate: RelateShape,
  store: string,
  statement: string
): Effect.Effect<number | undefined, RelateError> =>
  Effect.map(relate.queryEnvelope(store, statement), (env) =>
    countFromEnvelope(env.rows))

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
    workers: Flag.optional(Flag.String("workers"))
  },
  ({ limit, only, url, workers }) =>
    Effect.gen(function*() {
      const reader = yield* Reader
      const parseNum = (v: Option.Option<string>): number | undefined => {
        const raw = Option.getOrUndefined(v)
        if (raw === undefined) return undefined
        const n = Number(raw)
        return Number.isFinite(n) ? n : undefined
      }
      const summary = yield* reader.readAll({
        only: Option.getOrUndefined(only),
        limit: parseNum(limit),
        url: Option.getOrUndefined(url),
        workers: parseNum(workers),
        onPlan: (plan) =>
          Console.log(
            `read: schema ${plan.schema}, ${plan.todo} states to read, ${plan.cached} cached`
          )
      })
      yield* Console.log(
        `read: ${summary.ok} ok, ${summary.fail} failed; cache ${summary.schemaHash}.jsonl`
      )
    })
).pipe(Command.withDescription("Read the prose fields; needs OPENROUTER_API_KEY"))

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
    const inter = interpretationRows(loaded.lines, loaded.schema, tables.bl_record, tables.dreamsea_detail)
    for (const r of inter.rows) vault.add(r)
    const blByRef = new Map(tables.bl_record.map((r) => [(r["reference"] ?? "").trim(), r]))
    const textOf = (record: string, field: string): string | undefined => {
      if (!record.startsWith("british-library:")) return undefined
      const r = blByRef.get(record.slice("british-library:".length))
      return r === undefined ? undefined : (r[field] ?? "")
    }
    const resolution = runResolution(vault, inter.stats, textOf)
    // the ledger of verdicts (step 1.9): a reject suppresses the lead
    // of that pair from that heuristic; an accept marks it decided.
    // The lead rows stay as the heuristic wrote them; the verdict
    // rides the report, never the store.
    const verdicts = yield* loadVerdicts(fs, paths)
    const resolutionRows: Array<Row> = []
    const suppressed: Array<string> = []
    const accepted: Array<string> = []
    const verdictOf = new Map<string, string>()
    for (const v of verdicts) verdictOf.set(`${v.pair}\u0000${v.heuristic}`, v.verdict)
    for (const r of resolution.rows) {
      if (r.relation !== null) {
        const heuristic = String(r.props["heuristic"] ?? "")
        const v = verdictOf.get(`${r.src_name} -> ${r.tgt_name}\u0000${heuristic}`)
        if (v === "reject") {
          suppressed.push(`${r.src_name} -> ${r.tgt_name} (${heuristic})`)
          const c = resolution.report.heuristics[heuristic]
          if (typeof c === "number") resolution.report.heuristics[heuristic] = c - 1
          continue
        }
        if (v === "accept") accepted.push(`${r.src_name} -> ${r.tgt_name} (${heuristic})`)
      }
      resolutionRows.push(r)
    }
    if (verdicts.length > 0) {
      const reportJson = resolution.report.json as Record<string, Json> & {
        ledger?: Array<Record<string, Json>>
      }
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
    for (const r of resolutionRows) vault.add(r)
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

    // the manifest records what the store must hold; check makes it prove it
    const manifest: Json = {
      nodes: projection.nodeCounts,
      edges: projection.edgeCounts,
      heuristics: resolution.report.heuristics,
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
    if (!ok) {
      return yield* new RelateError({
        message: "project: the store's counts disagree with the rows"
      })
    }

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
const sortedJson = (value: Json): string => {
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

const NODE_ROWS =
  "MATCH (n) RETURN labels(n)[0] AS l, n.name AS name, properties(n) AS p"
const REL_ROWS =
  "MATCH (a)-[r]->(b) RETURN labels(a)[0] AS al, a.name AS an, type(r) AS t, " +
  "labels(b)[0] AS bl, b.name AS bn, properties(r) AS p"

interface DigestResult {
  readonly hash: string
  readonly count: number
  /** the engine's own jsonl lines, sorted per statement */
  readonly nodeLines: Array<string>
  readonly relLines: Array<string>
}

/** Hash the store's engine text; the statements concatenate. */
const digestOf = (
  relate: RelateShape,
  store: string
): Effect.Effect<DigestResult, RelateError> =>
  Effect.gen(function*() {
    const h = createHash("sha256")
    let count = 0
    const nodeLines = yield* relate.queryLines(store, NODE_ROWS)
    const relLines = yield* relate.queryLines(store, REL_ROWS)
    for (const lines of [nodeLines, relLines]) {
      lines.sort(cmpStr)
      for (const line of lines) {
        h.update(line, "utf8")
        h.update("\n", "utf8")
        count += 1
      }
    }
    return { hash: h.digest("hex"), count, nodeLines, relLines }
  })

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

const check = Command.make("check", {}, () =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const digestSvc = yield* Digest.Digest

    const failures: Array<string> = []
    const need = (cond: boolean, what: string): Effect.Effect<void> =>
      cond ? Effect.void : Effect.sync(() => {
        failures.push(what)
      })

    // L1 — a read is a span, or it is nothing
    yield* Console.log("law 1: a read is a span, or it is nothing")
    const loaded = yield* loadCacheLines
    const tables = yield* loadTables
    const shelfmarks = new Set<string>(
      tables.bl_record
        .map((r) => r["shelfmark"] ?? "")
        .filter((s) => s.length > 0)
    )
    const { rows: lawRows, failures: lawFailures } = readings(
      loaded.lines, loaded.schema, shelfmarks
    )
    const bad = lawFailures.filter((f) => f.kind === "value_not_in_text")
    yield* need(bad.length === 0, `${bad.length} inferred values not in their state`)

    // L2 — evidence rides the edge
    yield* Console.log("law 2: evidence rides the edge")
    for (const r of lawRows) {
      const p = r.props
      const src = r.src_name
      const field = String(p["field"] ?? "")
      yield* need(field.length > 0, `${src}: no field on an inferred row`)
      const sentence = p["sentence"]
      yield* need(
        typeof sentence === "string" && sentence.length > 0,
        `${src}/${field}: no sentence`
      )
      yield* need(p["origin"] === "inferred", "origin missing")
      yield* need(
        typeof p["spanStart"] === "number" && typeof p["spanEnd"] === "number",
        `${src}/${field}: no span`
      )
      yield* need(
        p["confidence"] !== undefined && p["confidence"] !== null,
        `${src}: no confidence`
      )
    }

    // L3 — a shared relation is earned
    yield* Console.log("law 3: a shared relation is earned")
    const notes = yield* fs.readFileString(paths.fieldsDoc)
    const mappingBytes = yield* fs.readFile(`${paths.decisions}/mapping.csv`)
    const mapping = parseCsvRows(new TextDecoder().decode(mappingBytes))
    const mapped = new Set<string>()
    for (const m of mapping) {
      const nid = (m["note_id"] ?? "").trim()
      yield* need(
        nid.length > 0 && notes.includes(`### ${nid} `),
        `${m["table"]}.${m["column"]}: note ${nid} missing from fields.md`
      )
      const relation = m["relation"] ?? ""
      if (relation.startsWith("(")) continue
      const dataset = m["dataset"] ?? ""
      const table = m["table"] ?? ""
      const column = m["column"] ?? ""
      mapped.add(`${dataset}\u0000${table}\u0000${normItem(column)}\u0000${relation}`)
    }
    const natRows = yield* nativeRowsOf
    for (const r of natRows) {
      if (r.relation === null) continue
      const key =
        `${r.dataset}\u0000${String(r.props["table"] ?? "")}\u0000${normItem(String(r.props["field"] ?? ""))}\u0000${r.relation}`
      yield* need(mapped.has(key), `unmapped native row: ${key} -> ${r.tgt_label}`)
    }

    // L4 — every relation target is a named node
    yield* Console.log("law 4: every relation target is a named node")
    const unnamed = yield* storeCount(
      relate,
      paths.store,
      "MATCH (n) WHERE n.name IS NULL RETURN count(n) AS c"
    )
    if (unnamed !== undefined) {
      yield* need(unnamed === 0, `${unnamed} nodes without a name`)
    }

    // L5 — the store gives back what the projection wrote
    yield* Console.log("law 5: the store gives back what the projection wrote")
    const manifestBytes = yield* fs.readFile(`${paths.data}/store-manifest.json`)
    const manifest = parseJson(new TextDecoder().decode(manifestBytes))
    const nodes = objectAt(manifest, "nodes")
    const edges = objectAt(manifest, "edges")
    if (nodes === undefined || edges === undefined) {
      yield* need(false, "store-manifest.json holds no counts")
    } else {
      for (const label of Object.keys(nodes).sort(cmpStr)) {
        const expected: number | undefined = nodes[label]
        const c = yield* storeCount(
          relate, paths.store, `MATCH (n:${label}) RETURN count(n) AS c`
        )
        if (c !== undefined && expected !== undefined) {
          yield* need(
            c === expected,
            `${label}: store holds ${c}, the projection wrote ${expected}`
          )
        }
      }
      for (const rel of Object.keys(edges).sort(cmpStr)) {
        const expected: number | undefined = edges[rel]
        const c = yield* storeCount(
          relate, paths.store, `MATCH ()-[r:${rel}]->() RETURN count(r) AS c`
        )
        if (c !== undefined && expected !== undefined) {
          yield* need(
            c === expected,
            `${rel}: store holds ${c}, the projection wrote ${expected}`
          )
        }
      }
    }

    // L6 — nothing secret
    yield* Console.log("law 6: nothing secret")
    // The pattern is built from parts so this file does not match
    // itself: it looks for a key's VALUE, not for the shape of the
    // pattern that hunts for it. The first build's law matched its own
    // source, and passed only because the checker was not yet tracked
    // when the gate ran.
    const keyish = new RegExp(["sk-or-", "v1-", "[A-Za-z0-9]{20,}"].join(""))
    const assigned = new RegExp(
      ["OPENROUTER_API_KEY", "\\s*=\\s*['\"]", "[^'\"]{16,}"].join("")
    )
    const git = yield* relate.runCaptured("git", ["-C", paths.root, "ls-files"])
      .pipe(Effect.catch(() => Effect.succeed({ code: -1, stdout: "", stderr: "" })))
    for (const name of git.stdout.split("\n")) {
      const file = name.trim()
      if (file.length === 0) continue
      const full = `${paths.root}/${file}`
      const stat = yield* fs.stat(full).pipe(Effect.option)
      if (Option.isNone(stat) || stat.value.size >= 4_000_000) continue
      const bytes = yield* fs.readFile(full).pipe(Effect.option)
      if (Option.isNone(bytes)) continue
      if (keyish.test(new TextDecoder().decode(bytes.value)) ||
        assigned.test(new TextDecoder().decode(bytes.value))) {
        yield* need(false, `${file}: key-shaped string`)
      }
    }

    // L7 — the manifest agrees
    yield* Console.log("law 7: the manifest agrees")
    const normBytes = yield* fs.readFile(`${paths.normalized}/MANIFEST.json`)
    const normParsed = parseJson(new TextDecoder().decode(normBytes))
    const tablesList = arrayAt(normParsed, "tables")
    if (tablesList === undefined || !Array.isArray(tablesList)) {
      yield* need(false, "MANIFEST.json holds no tables")
    } else {
      yield* need(tablesList.length === 10, `${tablesList.length} tables`)
      for (const t of tablesList) {
        const table = t as Record<string, Json>
        const file = table["file"]
        if (typeof file !== "string") {
          yield* need(false, "a table without a file name")
          continue
        }
        const p = `${paths.normalized}/${file}`
        if (!(yield* fs.exists(p))) {
          yield* need(false, `${file} missing`)
          continue
        }
        const bytes = yield* fs.readFile(p)
        const full = yield* digestSvc.digestHex(Digest.sha256, bytes)
        const expected = typeof table["sha256"] === "string" ? table["sha256"] : ""
        yield* need(full === expected, `${file}: sha256 differs`)
      }
    }

    // L8 — evidence on every relation
    yield* Console.log("law 8: evidence on every relation")
    const noOrigin = yield* storeCount(
      relate, paths.store,
      "MATCH ()-[r]->() WHERE r.origin IS NULL RETURN count(r) AS c"
    )
    if (noOrigin !== undefined) {
      yield* need(noOrigin === 0, `${noOrigin} relations without an origin`)
    }
    const inferredMissing = yield* storeCount(
      relate, paths.store,
      "MATCH ()-[r]->() WHERE r.origin = 'inferred' AND (r.sentence IS NULL " +
        "OR r.spanStart IS NULL OR r.spanEnd IS NULL OR r.spanSource IS NULL " +
        "OR r.confidence IS NULL) RETURN count(r) AS c"
    )
    if (inferredMissing !== undefined) {
      yield* need(
        inferredMissing === 0,
        `${inferredMissing} inferred relations without sentence, span or confidence`
      )
    }
    const nativeMissing = yield* storeCount(
      relate, paths.store,
      "MATCH ()-[r]->() WHERE r.origin = 'native' AND (r.field IS NULL " +
        "OR r.table IS NULL) RETURN count(r) AS c"
    )
    if (nativeMissing !== undefined) {
      yield* need(
        nativeMissing === 0,
        `${nativeMissing} native relations without field or table`
      )
    }

    // L9 — the store agrees with the declared model
    yield* Console.log("law 9: the store agrees with the declared model")
    const parsed = yield* loadOntology
    const doc: OntologyDoc = parsed.doc
    const heldRaw = yield* relate.ontologyEnvelope(
      paths.store,
      "CALL db.ontology.get('json') YIELD ontology RETURN ontology"
    )
    const heldText = heldRaw.rows[0]?.["ontology"]
    if (typeof heldText !== "string") {
      yield* need(false, "the store holds no ontology document")
    } else {
      const held = ontologyFromJson(parseJson(heldText) ?? null)
      if (held.doc === undefined) {
        for (const f of held.failures.slice(0, 5)) yield* need(false, `stored ontology: ${f}`)
      } else {
        const diffs = ontologyDiffs(doc, held.doc)
        for (const d of diffs.slice(0, 10)) yield* need(false, d)
        if (diffs.length > 10) yield* need(false, `...and ${diffs.length - 10} more ontology diffs`)
        if (diffs.length === 0) yield* Console.log("  the store's ontology is the declared one")
      }
    }
    // every node and relation in the store uses a declared label, type
    // and property key with the declared type: the digest's own rows
    const d = yield* digestOf(relate, paths.store)
    const rowProblems = new Map<string, number>()
    const note = (what: string): void => {
      rowProblems.set(what, (rowProblems.get(what) ?? 0) + 1)
    }
    for (const line of d.nodeLines) {
      const row = parseJson(line)
      if (row === null || typeof row !== "object" || Array.isArray(row)) {
        note("a node row that does not parse")
        continue
      }
      const o = row as Record<string, Json>
      const label = typeof o["l"] === "string" ? o["l"] : ""
      const props = (typeof o["p"] === "object" && o["p"] !== null && !Array.isArray(o["p"])
        ? o["p"]
        : {}) as Record<string, Json>
      for (const p of nodeRowProblems(doc, label, props).slice(0, 3)) note(p)
    }
    for (const line of d.relLines) {
      const row = parseJson(line)
      if (row === null || typeof row !== "object" || Array.isArray(row)) {
        note("a relation row that does not parse")
        continue
      }
      const o = row as Record<string, Json>
      const al = typeof o["al"] === "string" ? o["al"] : ""
      const t = typeof o["t"] === "string" ? o["t"] : ""
      const bl = typeof o["bl"] === "string" ? o["bl"] : ""
      const props = (typeof o["p"] === "object" && o["p"] !== null && !Array.isArray(o["p"])
        ? o["p"]
        : {}) as Record<string, Json>
      for (const p of relRowProblems(doc, t, al, bl, props).slice(0, 3)) note(p)
    }
    const distinct = Array.from(rowProblems.keys()).sort(cmpStr)
    if (distinct.length === 0) {
      yield* Console.log("  every row uses a declared label, type, key and type")
    } else {
      let rowsOff = 0
      for (const n of rowProblems.values()) rowsOff += n
      yield* need(false, `${rowsOff} row problems across ${distinct.length} kinds`)
      for (const what of distinct.slice(0, 10)) {
        yield* Console.log(`  - ${what}: ${rowProblems.get(what)}`)
      }
    }
    // the generated page agrees with the model too
    const counts = yield* storeNodeCounts(relate, paths.store)
    const page = yield* fs.readFileString(paths.modelDoc).pipe(Effect.option)
    if (Option.isNone(page)) {
      yield* need(false, "docs/model.md missing; run build or kolofon model")
    } else if (page.value !== modelPage(doc, counts)) {
      yield* need(false, "docs/model.md differs from the model; rerun build")
    }

    // L10 — no truncated result
    yield* Console.log("law 10: no truncated result")
    const nodeCount = yield* storeCount(
      relate, paths.store, "MATCH (n) RETURN count(n) AS c"
    )
    const relCount = yield* storeCount(
      relate, paths.store, "MATCH ()-[r]->() RETURN count(r) AS c"
    )
    if (nodeCount === undefined || relCount === undefined) {
      yield* need(false, "the store's counts did not come back")
    } else {
      yield* need(
        d.count === nodeCount + relCount,
        `the digest hashed ${d.count} rows; the store holds ${nodeCount} nodes + ${relCount} relations`
      )
      yield* Console.log(
        `  digest hashed ${d.count} rows; the store holds ${nodeCount} nodes + ${relCount} relations`
      )
    }

    yield* Console.log("")
    if (failures.length > 0) {
      yield* Console.log(`CHECK FAILED: ${failures.length}`)
      for (const f of failures.slice(0, 40)) yield* Console.log(` - ${f.slice(0, 240)}`)
      return yield* new RelateError({ message: "check: the laws do not hold" })
    }
    yield* Console.log("CHECK PASSED: every law holds")
  })
).pipe(Command.withDescription("The laws; exit 0 when they hold"))

const objectAt = (
  v: Json | undefined,
  key: string
): Record<string, number> | undefined => {
  if (v === undefined || typeof v !== "object" || Array.isArray(v)) return undefined
  const child = (v as Record<string, Json>)[key]
  if (child === undefined || typeof child !== "object" || Array.isArray(child)) {
    return undefined
  }
  const out: Record<string, number> = {}
  for (const [k, x] of Object.entries(child as Record<string, Json>)) {
    out[k] = typeof x === "number" ? x : Number(x)
  }
  return out
}

const arrayAt = (v: Json | undefined, key: string): Array<Json> | undefined => {
  if (v === undefined || typeof v !== "object" || Array.isArray(v)) return undefined
  const child = (v as Record<string, Json>)[key]
  return Array.isArray(child) ? child : undefined
}

const normItem = (column: string): string => column.replace(/item_\d+_/g, "item_N_")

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
const findingsJson = (plan: {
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
const SHAPES: ReadonlySet<string> = new Set([
  "value", "rows", "quote", "list", "pair", "tree", "chain", "bars", "dots", "path", "empty"
])

const FIELD_RE = /^[ \t]*\/\/[ \t]*(id|act|shape|rule|expectation|reason|question|source):[ \t]*(.*?)[ \t]*$/

/** A named query as a typed record (QUERY-BOOK.md): id, act, question,
 *  statement, params, shape, rule, expectation, reason, source. */
interface QueryRecord {
  readonly id: string
  readonly act: number
  readonly shape: string
  readonly question: string
  readonly rule?: string | undefined
  readonly expectation?: string | undefined
  readonly reason?: string | undefined
  readonly source?: string | undefined
  readonly params: Record<string, string>
  readonly statement: string
}

const parseQueryRecord = (
  file: string,
  text: string
): { record?: QueryRecord; failures: Array<string> } => {
  const failures: Array<string> = []
  const fields: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const m = FIELD_RE.exec(line)
    if (m === null) continue
    if (fields[m[1]!] !== undefined) failures.push(`${file}: field ${m[1]} declared twice`)
    fields[m[1]!] = m[2]!
  }
  const id = fields["id"]
  const base = file.replace(/\.cypher$/, "")
  if (id === undefined) failures.push(`${file}: no id field`)
  else if (id !== base.split("-")[0]) {
    failures.push(`${file}: id ${id} does not match the file name's ${base.split("-")[0]}`)
  }
  const actRaw = fields["act"]
  const act = Number(actRaw)
  if (actRaw === undefined || !Number.isInteger(act) || act < 1 || act > 10) {
    failures.push(`${file}: act must be 1 to 10`)
  }
  const shape = fields["shape"] ?? ""
  if (!SHAPES.has(shape)) failures.push(`${file}: "${shape}" is not a shape of the book`)
  const question = fields["question"] ?? ""
  if (question.length === 0) failures.push(`${file}: no question field`)
  const source = fields["source"]
  const { params } = parseQuestionFile(text)
  // the statement, with every $param substituted as the string its
  // record declares: a year is a string the store compares byte for
  // byte, never a number
  let statement = text
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n")
    .trim()
  for (const [k, v] of Object.entries(params)) {
    const needle = `$${k}`
    if (!statement.includes(needle)) continue
    statement = statement.split(needle).join(JSON.stringify(v))
  }
  if (source === undefined || source === "store") {
    if (statement.length === 0) failures.push(`${file}: no statement`)
  } else if (source !== "resolution-report") {
    failures.push(`${file}: unknown source ${source}`)
  }
  if (failures.length > 0) return { failures }
  return {
    record: {
      id: id!,
      act,
      shape,
      question,
      rule: fields["rule"],
      expectation: fields["expectation"],
      reason: fields["reason"],
      source,
      params,
      statement
    },
    failures: []
  }
}

// --- the lint against the declared model -----------------------------------

interface ModelVocabulary {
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
const modelLintFindings = (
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

interface ActEntry {
  readonly act: number
  readonly title: string
  readonly queries: ReadonlyArray<string>
}

interface MovementEntry {
  readonly id: string
  readonly title: string
  readonly acts: ReadonlyArray<ActEntry>
}

/** analysis/acts.yaml: the ten acts in five movements, with the coda
 *  and the afterword, each act owning its named queries in order. */
interface ActsDoc {
  readonly source: string
  readonly movements: ReadonlyArray<MovementEntry>
  readonly afterword?: { readonly title?: string; readonly queries?: ReadonlyArray<string> } | undefined
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)

const parseActsDoc = (text: string): { doc?: ActsDoc; failures: Array<string> } => {
  const failures: Array<string> = []
  let raw: unknown
  try {
    raw = parseYaml(text)
  } catch (e) {
    return { failures: [`acts.yaml does not parse: ${e}`] }
  }
  if (!isRecord(raw)) return { failures: ["acts.yaml is not a map"] }
  const source = typeof raw["source"] === "string" ? raw["source"] : ""
  const movementsRaw = raw["movements"]
  if (!Array.isArray(movementsRaw)) return { failures: ["acts.yaml holds no movements list"] }
  const movements: Array<MovementEntry> = []
  const actNumbers = new Set<number>()
  for (let i = 0; i < movementsRaw.length; i++) {
    const m = movementsRaw[i]
    const where = `movements[${i}]`
    if (!isRecord(m)) {
      failures.push(`${where}: a movement is not a map`)
      continue
    }
    const id = typeof m["id"] === "string" ? m["id"] : ""
    const title = typeof m["title"] === "string" ? m["title"] : ""
    const actsRaw = m["acts"]
    if (!Array.isArray(actsRaw)) {
      failures.push(`${where}: movement ${id} holds no acts list`)
      continue
    }
    const acts: Array<ActEntry> = []
    for (let j = 0; j < actsRaw.length; j++) {
      const a = actsRaw[j]
      const at = `${where}.acts[${j}]`
      if (!isRecord(a)) {
        failures.push(`${at}: an act is not a map`)
        continue
      }
      const act = Number(a["act"])
      if (!Number.isInteger(act) || act < 1 || act > 10) {
        failures.push(`${at}: act must be 1 to 10`)
        continue
      }
      if (actNumbers.has(act)) failures.push(`${at}: act ${act} appears twice`)
      actNumbers.add(act)
      const queriesRaw = a["queries"] ?? []
      if (!Array.isArray(queriesRaw)) {
        failures.push(`${at}: queries is not a list`)
        continue
      }
      const queries: Array<string> = []
      for (const q of queriesRaw) {
        if (typeof q === "string" && q.length > 0) queries.push(q)
        else failures.push(`${at}: a query name is not a string`)
      }
      acts.push({
        act,
        title: typeof a["title"] === "string" ? a["title"] : "",
        queries
      })
    }
    movements.push({ id, title, acts })
  }
  const afterwordRaw = raw["afterword"]
  let afterword: ActsDoc["afterword"] = undefined
  if (afterwordRaw !== undefined) {
    if (!isRecord(afterwordRaw)) {
      failures.push("afterword is not a map")
    } else {
      const queriesRaw = afterwordRaw["queries"] ?? []
      const queries = Array.isArray(queriesRaw)
        ? queriesRaw.filter((q): q is string => typeof q === "string" && q.length > 0)
        : []
      afterword = {
        title: typeof afterwordRaw["title"] === "string" ? afterwordRaw["title"] : "",
        queries
      }
    }
  }
  if (failures.length > 0) return { failures }
  return { doc: { source, movements, afterword }, failures: [] }
}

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

const diorama = Command.make("diorama", {}, () =>
  Effect.asVoid(buildDiorama())
).pipe(Command.withDescription("Write diorama.html: one file, the engine, the whole vault"))

const kolofon = Command.make("kolofon").pipe(
  Command.withDescription(
    "Kolofon: five open manuscript datasets in one Relate store, with the evidence on every relation."
  ),
  Command.withSubcommands([
    version, schema, rows, read, build, model, check, digest, query, outline, diorama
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
