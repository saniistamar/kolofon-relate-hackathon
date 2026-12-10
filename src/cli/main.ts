/**
 * The command line. One Effect program, one tree of commands, each
 * command a pure domain call wrapped in the services it needs.
 *
 * stdout carries the program's own answer and nothing else: the
 * logger is turned to stderr so a machine can read stdout.
 *
 * Commands: version, schema, rows, read, build, model, check, digest,
 * query. Every relate statement feeds on stdin and runs with
 * --read-only and --max-rows 0; the envelope's `truncated` flag is
 * checked. The build's ontology step is the one writable path.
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
import { nativeRows, type Tables } from "../domain/native.ts"
import { Vault, project } from "../domain/vault.ts"
import type { Row } from "../domain/rows.ts"
import type { PlatformError } from "effect/PlatformError"
import { parseCsvRows } from "../platform/csv.ts"
import { KolofonPaths } from "../platform/paths.ts"
import { Relate, type RelateShape, RelateError } from "../platform/relate.ts"
import { Reader } from "../platform/read-run.ts"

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
      dreamsea_detail: yield* readTable("dreamsea_detail"),
      wikisource_index: yield* readTable("wikisource_index"),
      wikisource_leaf: yield* readTable("wikisource_leaf"),
      wikidata_palmleaf: yield* readTable("wikidata_palmleaf"),
      kb_place: yield* readTable("kb_place"),
      kb_organisation: yield* readTable("kb_organisation")
    }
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

const nativeRowsOf: Effect.Effect<Array<Row>, PlatformError, LoadTablesR> =
  Effect.map(loadTables, (tables) => nativeRows(tables))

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

    // rows: native first, then the readings — the projection's order
    const vault = new Vault()
    const nat = yield* nativeRowsOf
    for (const r of nat) vault.add(r)
    const inf = yield* readingsRows
    for (const r of inf) vault.add(r)
    const projection = project(vault)

    // data/import/csv/ — the projection's CSVs, not committed
    if (yield* fs.exists(paths.import)) {
      yield* fs.remove(paths.import, { recursive: true })
    }
    yield* fs.makeDirectory(`${paths.import}/csv`, { recursive: true })
    const nodeArgs: Array<string> = []
    for (const f of projection.nodeFiles) {
      yield* fs.writeFileString(`${paths.import}/csv/${f.label}.nodes.csv`, f.text)
      nodeArgs.push("--nodes", `${f.label}=${paths.import}/csv/${f.label}.nodes.csv`)
    }
    const relArgs: Array<string> = []
    for (const f of projection.relFiles) {
      yield* fs.writeFileString(`${paths.import}/csv/${f.label}.rels.csv`, f.text)
      relArgs.push("--relationships", `${f.label}=${paths.import}/csv/${f.label}.rels.csv`)
    }

    const nodesTotal = Object.values(projection.nodeCounts).reduce((a, b) => a + b, 0)
    const edgesTotal = Object.values(projection.edgeCounts).reduce((a, b) => a + b, 0)
    yield* Console.log(
      `project: ${nodesTotal} nodes (${fmtCounts(projection.nodeCounts)})`
    )
    yield* Console.log(
      `project: ${edgesTotal} edges (${fmtCounts(projection.edgeCounts)})`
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
      store: "kolofon.rl"
    }
    yield* fs.writeFileString(
      `${paths.data}/store-manifest.json`,
      sortedJson(manifest) + "\n"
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
  "Rebuild kolofon.rl from data/ (readings + native + projection + the declared model)"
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

const query = Command.make(
  "query",
  { file: Argument.String("file") },
  ({ file }) =>
    Effect.gen(function*() {
      const relate = yield* Relate
      yield* relate.assertVersion
      const fs = yield* FileSystem.FileSystem
      const paths = yield* KolofonPaths
      const path = yield* Path.Path
      let p: string = file
      if (!path.isAbsolute(p)) {
        const candidate = path.join(paths.queries, path.basename(p))
        if (yield* fs.exists(candidate)) p = candidate
      }
      if (!(yield* fs.exists(p))) {
        return yield* new RelateError({ message: `query: no file at ${p}` })
      }
      const text = yield* fs.readFileString(p)
      const { body, params, question } = buildCypher(text)
      const env = yield* relate.queryEnvelope(paths.store, body)
      const result: Json = {
        query: path.basename(p),
        question,
        params,
        result: {
          columns: env.columns as unknown as Json,
          rows: env.rows as unknown as Json,
          truncated: env.truncated
        }
      }
      yield* fs.makeDirectory(paths.results, { recursive: true })
      const out = path.join(
        paths.results,
        `${path.basename(p).replace(/\.cypher$/, "")}.json`
      )
      yield* fs.writeFileString(out, sortedJson(result) + "\n")
      yield* Console.log(
        `query: ${path.basename(p)} -> ${env.rows.length} rows -> ${out}`
      )
    })
).pipe(Command.withDescription("Run one named query with its parameters; writes queries/results/"))

const PARAM_RE = /^[ \t]*\/\/[ \t]*param:[ \t]*(\w+)[ \t]*=[ \t]*(.*?)[ \t]*$/
const QUESTION_RE = /^[ \t]*\/\/[ \t]*question:[ \t]*(.*)$/

const buildCypher = (
  text: string
): { body: string; params: Record<string, string>; question: string } => {
  const params: Record<string, string> = {}
  let question = ""
  for (const line of text.split(/\r?\n/)) {
    const m = PARAM_RE.exec(line)
    if (m !== null) params[m[1]!] = m[2]!
    const q = QUESTION_RE.exec(line)
    if (q !== null && question === "") question = q[1]!.trim()
  }
  let body = text
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n")
    .trim()
  for (const [k, v] of Object.entries(params)) {
    const needle = `$${k}`
    if (!body.includes(needle)) continue
    const rep = /^-?\d+(\.\d+)?$/.test(v) ? v : JSON.stringify(v)
    body = body.split(needle).join(rep)
  }
  return { body, params, question }
}

// --- the tree ---------------------------------------------------------------

const kolofon = Command.make("kolofon").pipe(
  Command.withDescription(
    "Kolofon: five open manuscript datasets in one Relate store, with the evidence on every relation."
  ),
  Command.withSubcommands([
    version, schema, rows, read, build, model, check, digest, query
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
