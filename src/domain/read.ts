/**
 * The reads, pure core: one request per state, cached by schema hash.
 *
 * The cache line shape, the key that binds the schema hash and the
 * state hash, and the scrubbing of provider account metadata at
 * write time. The HTTP call and the append log live in the platform.
 */
import { stateHash } from "./hash.ts"
import { Effect } from "effect"
import { Digest } from "effect/crypto"
import type { Json } from "./json.ts"
import { type SchemaDef, splitSentences, stated } from "./schema.ts"

export const WORKERS = 6

/** provider account metadata never enters the record */
export const SCRUB_KEYS: ReadonlySet<string> = new Set([
  "user_id", "account_id", "user", "accounts", "organization_id"
])

export const scrub = (value: Json): Json => {
  if (value !== null && typeof value === "object") {
    if (Array.isArray(value)) return value.map(scrub)
    const out: { [k: string]: Json } = {}
    for (const [k, v] of Object.entries(value)) {
      if (SCRUB_KEYS.has(k)) continue
      out[k] = scrub(v)
    }
    return out
  }
  return value
}

export interface State {
  readonly class: string
  readonly record: string
  readonly index: number
  readonly text: string
}

/** Every state to read, from the committed table (read.states). */
export const states = (
  schema: SchemaDef,
  blRows: ReadonlyArray<{ readonly [col: string]: string }>
): Array<State> => {
  const out: Array<State> = []
  for (const c of schema.classes) {
    const field = c.recordField
    for (const r of blRows) {
      const text = (r[field] ?? "").trim()
      if (text.length === 0) continue
      if (c.grain === "sentence") {
        splitSentences(text).forEach((part, i) => {
          out.push({ class: c.name, record: r["shelfmark"] ?? "", index: i, text: part })
        })
      } else {
        out.push({ class: c.name, record: r["shelfmark"] ?? "", index: 0, text })
      }
    }
  }
  return out
}

export interface CacheKey {
  readonly class: string
  readonly record: string
  readonly index: number
  readonly state_hash: string
}

export const keyOf = (
  s: State
): Effect.Effect<CacheKey, never, Digest.Digest> =>
  Effect.map(stateHash(s.text), (state_hash) => ({
    class: s.class,
    record: s.record,
    index: s.index,
    state_hash
  }))

export interface StateKeyed {
  readonly state: State
  readonly key: CacheKey
}

/** The todo list: states whose key has no good line in the cache. */
export const todoStates = (
  all: ReadonlyArray<StateKeyed>,
  done: ReadonlySet<string>
): Array<StateKeyed> =>
  all.filter((s) => !done.has(identOf(s.key)))

export const identOf = (k: CacheKey): string =>
  `${k.class}\u0000${k.record}\u0000${k.index}\u0000${k.state_hash}`

/**
 * The request body. The endpoint requires an explicit type on every
 * field; list fields carry their item type too.
 */
export const requestBody = (
  model: string,
  s: StateKeyed,
  schema: SchemaDef
): { [k: string]: Json } => {
  const cdef = schema.classes.find((c) => c.name === s.state.class)
  const fields: { [k: string]: Json } = {}
  for (const f of cdef?.fields ?? []) {
    fields[f.name] = f.type === "list"
      ? { instructions: f.instructions, type: "list", items: f.items ?? "text" }
      : { instructions: f.instructions, type: "text" }
  }
  return { model, state: s.state.text, fields }
}

/** A truthy-but-unstated value check used by the readings gate. */
export const isStatedValue = stated
