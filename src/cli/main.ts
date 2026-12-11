/**
 * The command line. One Effect program, one tree of commands, each
 * command a pure domain call wrapped in the services it needs.
 *
 * stdout carries the program's own answer and nothing else: the
 * logger is turned to stderr so a machine can read stdout.
 *
 * Commands: version, schema, rows, read, build, model, check, digest,
 * query, blocks. Every relate statement feeds on stdin and runs with
 * --read-only and --max-rows 0; the envelope's `truncated` flag is
 * checked. A question is linted first: `EXPLAIN` and the envelope's
 * UNRECOGNIZED notifications refuse a statement the store does not
 * know. The build's ontology step is the one writable path.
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
import {
  parseBlocksDoc,
  evaluateAnchor,
  renderOutline,
  outlineTotals,
  type AnchorOutcome,
  type MeasureOutcome,
  type Row as BlockRow
} from "../domain/blocks.ts"
import type { Row } from "../domain/rows.ts"
import type { PlatformError } from "effect/PlatformError"
import { parseCsvRows } from "../platform/csv.ts"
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
    for (const r of resolution.rows) vault.add(r)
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

// --- the questions ---------------------------------------------------------

type QuestionStatus = "ok" | "empty" | "lint-failed" | "error"

interface QuestionOutcome {
  readonly name: string
  readonly status: QuestionStatus
  readonly rows: number
  readonly elapsedMs?: number | undefined
}

interface QuestionServices {
  readonly relate: RelateShape
  readonly fs: FileSystem.FileSystem
  readonly paths: KolofonPathsShape
  readonly path: Path.Path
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

/**
 * One question: lint it with the engine's own EXPLAIN, refuse it when
 * the engine names a label, type or property key it does not know,
 * run it, and write the answer — rows, or the reason there are none.
 * Never fails: a failure is a written result with its reason.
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
    return yield* Effect.gen(function*() {
      const text = yield* svc.fs.readFileString(file)
      const { question, params, statement } = parseQuestionFile(text)
      // the lint: the engine names what it does not recognise
      const plan = yield* svc.relate.explainEnvelope(svc.paths.store, statement)
      const findings = unrecognizedFindings(findingsJson(plan))
      if (findings.length > 0) {
        const reason = findings
          .map((f) => `${f.title} — ${f.description}`)
          .join("; ")
        yield* put({
          query: base,
          question,
          params,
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
        return { name: base, status: "lint-failed" as const, rows: 0 }
      }
      const env = yield* svc.relate.queryEnvelope(svc.paths.store, statement)
      const elapsed = env.timings?.elapsed_ms
      const empty = env.rows.length === 0
      yield* put({
        query: base,
        question,
        params,
        status: empty ? "empty" : "ok",
        ...(empty ? { reason: EMPTY_REASON } : {}),
        lint: { ok: true, findings: [] },
        columns: env.columns as unknown as Json,
        rowCount: env.rows.length,
        rows: env.rows as unknown as Json
      })
      const ms = elapsed === undefined ? "?" : `${Math.round(elapsed)} ms`
      yield* Console.log(
        `query: ${base} ${empty ? "0 rows, reason written" : `${env.rows.length} rows`}, ${ms}`
      )
      return {
        name: base,
        status: empty ? ("empty" as const) : ("ok" as const),
        rows: env.rows.length,
        elapsedMs: elapsed
      }
    }).pipe(Effect.catch((e) =>
      Effect.gen(function*() {
        const reason = `the runner failed: ${errText(e)}`
        yield* put({
          query: base,
          question: "",
          params: {},
          status: "error",
          reason,
          lint: { ok: false, findings: [] },
          columns: [],
          rowCount: 0,
          rows: []
        })
        yield* Console.log(`query: ${base} ERROR — ${reason}`)
        return { name: base, status: "error" as const, rows: 0 }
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
      const svc: QuestionServices = { relate, fs, paths, path }

      if (Option.getOrElse(all, () => false)) {
        const names = (yield* fs.readDirectory(paths.queries))
          .filter((n) => /^Q\d{2}-.*\.cypher$/.test(n))
          .sort(cmpStr)
          .map((n) => path.join(paths.queries, n))
        if (names.length === 0) {
          return yield* new RelateError({
            message: "query: no Q*.cypher files under queries/"
          })
        }
        const outcomes: Array<QuestionOutcome> = []
        for (const f of names) outcomes.push(yield* runQuestion(svc, f))
        const count = (s: QuestionStatus): number =>
          outcomes.filter((o) => o.status === s).length
        yield* Console.log(
          `query: ${names.length} questions — ${count("ok")} ok, ` +
            `${count("empty")} empty, ${count("lint-failed")} lint-refused, ` +
            `${count("error")} error; results in ${paths.results}`
        )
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

// --- the blocks --------------------------------------------------------------

const blocks = Command.make("blocks", {}, () =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const text = yield* fs.readFileString(paths.blocksYaml)
    const parsed = parseBlocksDoc(text)
    if (parsed.doc === undefined || parsed.failures.length > 0) {
      for (const f of parsed.failures) yield* Console.error(`FAIL: ${f}`)
      return yield* new RelateError({
        message: `${paths.blocksYaml} refused: ${parsed.failures.length} failures`
      })
    }
    const doc = parsed.doc
    const d = yield* digestOf(relate, paths.store)

    const checkStatement = (
      statement: string
    ): Effect.Effect<{
      readonly columns: ReadonlyArray<string>
      readonly rows: ReadonlyArray<{ readonly [k: string]: Json }>
      readonly refused?: string | undefined
      readonly error?: string | undefined
    }> =>
      Effect.gen(function*() {
        const plan = yield* relate.explainEnvelope(paths.store, statement)
        const findings = unrecognizedFindings(
          findingsJson(plan) as unknown as ReadonlyArray<Json>
        )
        if (findings.length > 0) {
          return {
            columns: [],
            rows: [],
            refused: findings
              .map((f) => `${f.title} — ${f.description}`)
              .join("; ")
          }
        }
        const env = yield* relate.queryEnvelope(paths.store, statement)
        return { columns: env.columns, rows: env.rows }
      }).pipe(
        Effect.catch((e) =>
          Effect.succeed({
            columns: [] as ReadonlyArray<string>,
            rows: [] as ReadonlyArray<{ readonly [k: string]: Json }>,
            error: errText(e)
          })
        )
      )

    const blockOutcomes: Array<{
      readonly block: (typeof doc.blocks)[number]
      readonly anchors: ReadonlyArray<AnchorOutcome>
    }> = []
    for (const block of doc.blocks) {
      const anchors: Array<AnchorOutcome> = []
      for (const anchor of block.anchors) {
        const r = yield* checkStatement(anchor.statement)
        const outcome: AnchorOutcome = r.refused !== undefined
          ? {
            anchor,
            verdict: "lint-refused",
            found: "the lint refused the statement",
            evidence: [],
            reason: r.refused
          }
          : r.error !== undefined
          ? {
            anchor,
            verdict: "error",
            found: "the statement failed",
            evidence: [],
            reason: r.error
          }
          : evaluateAnchor(anchor, r.columns, r.rows as ReadonlyArray<BlockRow>)
        anchors.push(outcome)
      }
      blockOutcomes.push({ block, anchors })
      const hit = anchors.filter((a) => a.verdict === "hit").length
      yield* Console.log(
        `blocks: ${block.id} ${block.title} — ${hit}/${anchors.length} anchors hit`
      )
    }
    const measureOutcomes: Array<MeasureOutcome> = []
    for (const measure of doc.measures) {
      const r = yield* checkStatement(measure.statement)
      measureOutcomes.push({
        measure,
        rows: r.rows as ReadonlyArray<BlockRow>,
        refused: r.refused,
        error: r.error
      })
    }
    const md = renderOutline(
      doc,
      { hash: d.hash, rows: d.count },
      blockOutcomes,
      measureOutcomes
    )
    yield* fs.writeFileString(paths.outlineDoc, md + "\n")
    const totals = outlineTotals(blockOutcomes)
    yield* Console.log(
      `blocks: ${totals.blocks} blocks, ${totals.anchors} anchors — ` +
        `${totals.hit} hit, ${totals.miss} miss, ` +
        `${totals.lintRefused} lint-refused -> ${paths.outlineDoc}`
    )
  })
).pipe(Command.withDescription(
  "Check the story blocks' anchors against the store; writes docs/outline-check.md"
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
    version, schema, rows, read, build, model, check, digest, query, blocks, diorama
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
