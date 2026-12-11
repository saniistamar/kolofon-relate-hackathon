/**
 * The shared loaders: schema.toml, the normalized tables, layer 0's
 * MANIFEST.json, and the read cache. Every command reads through
 * these; nothing loads its own copy. The loader types name the
 * services each one needs — the command layers provide them.
 */
import { createHash } from "node:crypto"
import { Console, Effect, FileSystem } from "effect"
import { Digest } from "effect/crypto"
import type { PlatformError } from "effect/PlatformError"
import { parseSchema, type SchemaDef } from "../domain/schema.ts"
import { schemaHash } from "../domain/hash.ts"
import { parseJson, type Json } from "../domain/json.ts"
import { cmpStr } from "../domain/json.ts"
import { parseManifest, type Manifest, type DatasetDef } from "../domain/manifest.ts"
import type { CacheLine } from "../domain/readings.ts"
import type { Tables } from "../domain/native.ts"
import { manifestAgreementFindings } from "../domain/laws.ts"
import { parseCsv, parseCsvRows, rowsOf, type CsvRow } from "../platform/csv.ts"
import { KolofonPaths } from "../platform/paths.ts"
import { RelateError } from "../platform/relate.ts"

export type LoadSchemaR = FileSystem.FileSystem | KolofonPaths | Digest.Digest
export type LoadSchemaE = RelateError | PlatformError

export const loadSchema: Effect.Effect<LoadedSchema, LoadSchemaE, LoadSchemaR> = Effect.gen(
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

export interface LoadedSchema {
  readonly schema: SchemaDef
  readonly hash: string
}

export type LoadTablesR = FileSystem.FileSystem | KolofonPaths

export const loadTables: Effect.Effect<Tables, PlatformError, LoadTablesR> =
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

export type LoadManifestE = PlatformError | RelateError

/** MANIFEST.json: the ten tables of layer 0, as they stand. */
export const loadManifest: Effect.Effect<Manifest, LoadManifestE, LoadTablesR> =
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

/** One normalized table, as the file holds it: the columns in the
 *  order the header names them, and the rows in the file's order. */
export interface NormalizedTable {
  readonly dataset: string
  readonly table: string
  readonly file: string
  readonly licence: string
  readonly sha256: string
  readonly columns: ReadonlyArray<string>
  readonly rows: ReadonlyArray<CsvRow>
}

export interface LoadedNormalized {
  readonly datasets: ReadonlyArray<DatasetDef>
  readonly tables: ReadonlyArray<NormalizedTable>
}

/** Every table the manifest declares, read and verified: the sha256
 *  and the row count of each file must be the manifest's, and the
 *  directory must hold no table the manifest does not declare. The
 *  rule is law 12's own, so the table view and the gate agree. */
export const loadNormalized: Effect.Effect<LoadedNormalized, LoadManifestE, LoadTablesR> =
  Effect.gen(function*() {
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const manifest = yield* loadManifest
    const tables: Array<NormalizedTable> = []
    const actual: Array<{ file: string; sha256: string; rows: number }> = []
    for (const t of manifest.tables) {
      const p = `${paths.normalized}/${t.file}`
      if (!(yield* fs.exists(p))) {
        return yield* new RelateError({
          message: `${t.file} is declared in MANIFEST.json and is absent`
        })
      }
      const bytes = yield* fs.readFile(p)
      const records = parseCsv(new TextDecoder().decode(bytes))
      const columns = records[0] ?? []
      const rows = rowsOf(records)
      actual.push({
        file: t.file,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        rows: rows.length
      })
      tables.push({
        dataset: t.dataset,
        table: t.table,
        file: t.file,
        licence: t.licence,
        sha256: t.sha256,
        columns,
        rows
      })
    }
    const listed = (yield* fs.exists(paths.normalized))
      ? (yield* fs.readDirectory(paths.normalized)).filter((f) => f.endsWith(".csv")).sort(cmpStr)
      : []
    const findings = manifestAgreementFindings(manifest.tables, actual, listed)
    if (findings.length > 0) {
      for (const f of findings) yield* Console.error(`FAIL: ${f}`)
      return yield* new RelateError({
        message: `the manifest does not agree with the tables: ${findings.length} findings`
      })
    }
    return { datasets: manifest.datasets, tables }
  })

export type LoadCacheR = FileSystem.FileSystem | KolofonPaths | Digest.Digest

export const loadCacheLines: Effect.Effect<
  LoadedCache,
  LoadSchemaE,
  LoadCacheR
> = Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* KolofonPaths
  const loaded = yield* loadSchema
  const cacheFile = `${paths.calls}/${loaded.hash}.jsonl`
  const lines = yield* readCacheLines(fs, cacheFile)
  return { schema: loaded.schema, hash: loaded.hash, lines, cacheFile }
})

export interface LoadedCache {
  readonly schema: SchemaDef
  readonly hash: string
  readonly lines: Array<CacheLine>
  readonly cacheFile: string
}

/** The colophon round's schema and its cache: the file
 *  `schema-colophon.toml`, whose sha256 keys its own cache beside the
 *  Library's. The cache is absent until a read has run, and then the
 *  loader returns no colophon — the build stands without it, as it did
 *  before the stretch. A cache present with a refused schema is a loud
 *  failure: the values would have nowhere to name their class. */
export type LoadColophonCache = Effect.Effect<
  ColophonCache | undefined,
  LoadSchemaE,
  LoadCacheR
>

export interface ColophonCache {
  readonly schema: SchemaDef
  readonly hash: string
  readonly lines: Array<CacheLine>
  readonly cacheFile: string
}

export const loadColophonCache: LoadColophonCache = Effect.gen(function*() {
  const fs = yield* FileSystem.FileSystem
  const paths = yield* KolofonPaths
  const bytes = yield* fs.readFile(paths.schemaColophonToml)
  const h = yield* schemaHash(bytes)
  const text = new TextDecoder().decode(bytes)
  const cacheFile = `${paths.calls}/${h}.jsonl`
  const exists = yield* fs.exists(cacheFile)
  if (!exists) return undefined
  const { schema, failures } = parseSchema(text)
  if (failures.length > 0 || schema.classes.length === 0) {
    for (const f of failures) yield* Console.error(`FAIL: ${f}`)
    return yield* new RelateError({ message: "schema-colophon.toml refused" })
  }
  const lines = yield* readCacheLines(fs, cacheFile)
  return { schema, hash: h, lines, cacheFile }
})

const readCacheLines = (
  fs: FileSystem.FileSystem,
  cacheFile: string
): Effect.Effect<Array<CacheLine>, PlatformError> =>
  Effect.gen(function*() {
    const lines: Array<CacheLine> = []
    const exists = yield* fs.exists(cacheFile)
    if (!exists) return lines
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
    return lines
  })
