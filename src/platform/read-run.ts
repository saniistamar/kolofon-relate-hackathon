/**
 * The read step's orchestration: one POST per state to the extraction
 * endpoint, the append-only cache log, the supersession rule. The key
 * comes from OPENROUTER_API_KEY and stops the run when absent; a
 * rerun with the cache present makes no network call.
 */
import { FileSystem, Path } from "effect"
import type { PlatformError } from "effect/PlatformError"
import { Context, Console, Effect, Layer, Ref } from "effect"
import { Semaphore } from "effect"
import { Digest } from "effect/crypto"
import { HttpClient, HttpClientRequest } from "effect/http"
import { Schema } from "effect"
import {
  keyOf,
  requestBody,
  scrub,
  states as planStates,
  WORKERS
} from "../domain/read.ts"
import { canonicalJson, parseJson, truthy, type Json } from "../domain/json.ts"
import { schemaHash } from "../domain/hash.ts"
import { goodLines, isGoodLine, type CacheLine } from "../domain/readings.ts"
import { parseSchema } from "../domain/schema.ts"
import { parseCsvRows } from "./csv.ts"
import { apiKey, extractUrl, KEY_ENV, PINNED_MODELS, KolofonPaths } from "./paths.ts"

export class ReadNoKey extends Schema.TaggedError<ReadNoKey>()("ReadNoKey", {
  message: Schema.String
}) {}

export class ReadFailed extends Schema.TaggedError<ReadFailed>()("ReadFailed", {
  message: Schema.String
}) {}

export interface ReadSummary {
  readonly schemaHash: string
  readonly todo: number
  readonly cached: number
  readonly ok: number
  readonly fail: number
}

export interface ReadOptions {
  readonly only?: string | undefined
  readonly limit?: number | undefined
  readonly url?: string | undefined
  readonly workers?: number | undefined
  /** Which schema the round runs under: the Library's prose fields
   *  ("library", the default) or the DREAMSEA colophons ("colophon",
   *  under schema-colophon.toml — its hash keys its own cache). */
  readonly which?: "library" | "colophon" | undefined
  /** Called with the plan before the first request goes out. */
  readonly onPlan?: ((plan: {
    schema: string
    todo: number
    cached: number
  }) => Effect.Effect<void>) | undefined
}

export interface ReaderShape {
  readonly readAll: (
    options: ReadOptions
  ) => Effect.Effect<
    ReadSummary,
    ReadNoKey | ReadFailed | PlatformError,
    HttpClient.HttpClient | KolofonPaths | FileSystem.FileSystem | Digest.Digest | Path.Path
  >
}

export class Reader extends Context.Service<Reader, ReaderShape>()("kolofon/reader") {
  static readonly layer: Layer.Layer<Reader> = Layer.effect(
    Reader,
    Effect.sync(() => Reader.of({ readAll: readAllImpl }))
  )
}

const cacheLineText = (
  schema: string,
  key: { class: string; record: string; index: number; state_hash: string },
  body: { [k: string]: Json },
  status: number,
  response: Json
): string =>
  canonicalJson({
    schema,
    key,
    request: body,
    status,
    response: scrub(response)
  })

const parseCache = (text: string): Array<CacheLine> => {
  const lines: Array<CacheLine> = []
  for (const line of text.split("\n")) {
    if (line.trim().length === 0) continue
    const parsed = parseJson(line)
    if (parsed === undefined || !isRecord(parsed)) continue
    const k = parsed["key"]
    const req = parsed["request"]
    if (!isRecord(k) || !isRecord(req)) continue
    lines.push({
      key: {
        class: strOf(k["class"]),
        record: strOf(k["record"]),
        index: numOf(k["index"]),
        state_hash: strOf(k["state_hash"])
      },
      request: { state: strOf(req["state"]) },
      status: numOf(parsed["status"]),
      response: parsed["response"] ?? null
    })
  }
  return lines
}

const isRecord = (v: Json | undefined): v is { [key: string]: Json } =>
  typeof v === "object" && v !== null && !Array.isArray(v)

const strOf = (v: Json | undefined): string => (typeof v === "string" ? v : "")
const numOf = (v: Json | undefined): number => (typeof v === "number" ? v : 0)

export const readAllImpl = (
  options: ReadOptions
): Effect.Effect<
  ReadSummary,
  ReadNoKey | ReadFailed | PlatformError,
  HttpClient.HttpClient | KolofonPaths | FileSystem.FileSystem | Digest.Digest | Path.Path
> =>
  Effect.gen(function*() {
    const key = apiKey()
    if (key === undefined) {
      return yield* new ReadNoKey({
        message:
          `read: no ${KEY_ENV} in the environment; ` +
          "the reads stay in the cache as they are"
      })
    }
    const url = options.url ?? extractUrl()
    const paths = yield* KolofonPaths
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path

    // the schema, byte for byte: its hash keys the cache. The Library's
    // schema reads the prose fields; the colophon schema reads the
    // DREAMSEA colophons (its [meta] names the table and the key).
    const which = options.which ?? "library"
    const schemaPath = which === "colophon" ? paths.schemaColophonToml : paths.schemaToml
    const bytes = yield* fs.readFile(schemaPath)
    const h = yield* schemaHash(bytes)
    const { schema, failures: schemaFailures } = parseSchema(new TextDecoder().decode(bytes))
    if (schemaFailures.length > 0) {
      return yield* new ReadFailed({
        message: `read: schema refused: ${schemaFailures.join("; ")}`
      })
    }
    if (!PINNED_MODELS.has(schema.model)) {
      return yield* new ReadFailed({
        message: `read: model.name ${schema.model} is not one of the pinned reads ` +
          `[${[...PINNED_MODELS].sort().join(", ")}]`
      })
    }

    const cacheFile = path.join(paths.calls, `${h}.jsonl`)
    yield* fs.makeDirectory(paths.calls, { recursive: true })

    // the states, and the keys already good in the cache. The source
    // table and the record's key column come from the schema's meta
    // when it declares them (the colophon schema does); the Library's
    // prose rides bl_record.csv, keyed by shelfmark.
    const tableFile = schema.meta?.table ?? "bl_record"
    const keyColumn = schema.meta?.key ?? "shelfmark"
    const srcBytes = yield* fs.readFile(path.join(paths.normalized, `${tableFile}.csv`))
    const srcRows = parseCsvRows(parseTable(srcBytes))
    const plan: Array<{
      state: ReturnType<typeof planStates>[number]
      key: { class: string; record: string; index: number; state_hash: string }
    }> = []
    for (const s of planStates(schema, srcRows, { keyColumn })) {
      plan.push({ state: s, key: yield* keyOf(s) })
    }
    const done = new Set<string>()
    const cacheExists = yield* fs.exists(cacheFile)
    if (cacheExists) {
      const cacheText = yield* fs.readFileString(cacheFile)
      for (const l of goodLines(parseCache(cacheText))) {
        if (isGoodLine(l)) done.add(identOf(l.key))
      }
    }

    let todo = plan.filter((s) => !done.has(identOf(s.key)))
    if (options.only !== undefined) {
      todo = todo.filter((s) => s.state.class === options.only)
    }
    if (options.limit !== undefined) {
      todo = todo.slice(0, Math.max(0, Math.floor(options.limit)))
    }

    if (options.onPlan !== undefined) {
      yield* options.onPlan({ schema: h, todo: todo.length, cached: done.size })
    }

    const client = yield* HttpClient.HttpClient
    const okRef = yield* Ref.make(0)
    const failRef = yield* Ref.make(0)
    const writeLock = Semaphore.makeUnsafe(1)

    yield* Effect.forEach(todo, (s) =>
      Effect.gen(function*() {
        const body = requestBody(schema.model, s, schema)
        const outcome = yield* postOne(client, url, key, body)
        const status: number = outcome.status
        let response: Json = typeof outcome.response === "string"
          ? ({ error: { raw: outcome.response.slice(0, 2000) } } as Json)
          : outcome.response
        if (typeof response === "string") {
          const parsed = parseJson(response)
          response = parsed !== undefined
            ? parsed
            : ({ error: { raw: response.slice(0, 2000) } } as Json)
        }
        const good = status === 200 && isRecord(response) && !truthy(response["truncated"])
        yield* writeLock.withPermit(
          fs.writeFileString(cacheFile, cacheLineText(h, s.key, body, status, response) + "\n", { flag: "a" })
        )
        if (good) {
          yield* Ref.update(okRef, (n) => n + 1)
        } else {
          yield* Ref.update(failRef, (n) => n + 1)
          const why = isRecord(response) && truthy(response["truncated"])
            ? "truncated"
            : `HTTP ${status}`
          yield* Console.error(`  ${s.state.class} ${s.state.record}#${s.state.index}: ${why}`)
        }
      }), { concurrency: options.workers ?? WORKERS, discard: true })

    const ok = yield* Ref.get(okRef)
    const fail = yield* Ref.get(failRef)
    if (fail > 0) {
      return yield* new ReadFailed({
        message: `read: ${ok} ok, ${fail} failed; cache ${path.basename(cacheFile)}`
      })
    }
    return { schemaHash: h, todo: todo.length, cached: done.size, ok, fail }
  })

const identOf = (k: { class: string; record: string; index: number; state_hash: string }): string =>
  `${k.class}\u0000${k.record}\u0000${k.index}\u0000${k.state_hash}`

const parseTable = (bytes: Uint8Array): string => new TextDecoder().decode(bytes)

interface Outcome {
  readonly status: number
  readonly response: Json | string
}

const postOne = (
  client: HttpClient.HttpClient,
  url: string,
  key: string,
  body: { [k: string]: Json }
): Effect.Effect<Outcome> =>
  Effect.gen(function*() {
    const bytes = new TextEncoder().encode(canonicalJson(body))
    const request = HttpClientRequest.post(url).pipe(
      HttpClientRequest.bearerToken(key),
      HttpClientRequest.bodyUint8Array(bytes, "application/json")
    )
    const response = yield* client.execute(request)
    const status = response.status
    const text = yield* response.text
    const parsed = parseJson(text)
    return { status, response: parsed !== undefined ? parsed : text }
  }).pipe(
    Effect.timeout("6 minutes"),
    Effect.catch((e) => Effect.succeed({ status: -1, response: `${e}` }))
  )
