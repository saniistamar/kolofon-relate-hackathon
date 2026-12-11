/**
 * The shared loaders: schema.toml, the normalized tables, layer 0's
 * MANIFEST.json, and the read cache. Every command reads through
 * these; nothing loads its own copy. The loader types name the
 * services each one needs — the command layers provide them.
 */
import { Console, Effect, FileSystem } from "effect"
import { Digest } from "effect/crypto"
import type { PlatformError } from "effect/PlatformError"
import { parseSchema, type SchemaDef } from "../domain/schema.ts"
import { schemaHash } from "../domain/hash.ts"
import { parseJson, type Json } from "../domain/json.ts"
import { parseManifest, type Manifest } from "../domain/manifest.ts"
import type { CacheLine } from "../domain/readings.ts"
import type { Tables } from "../domain/native.ts"
import { parseCsvRows } from "../platform/csv.ts"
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
