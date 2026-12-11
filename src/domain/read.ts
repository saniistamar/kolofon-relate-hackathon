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

/**
 * A text holds Latin letters only when every letter it carries is a
 * Latin-script letter, and at least one letter sits in it. Marks,
 * digits, punctuation and symbols pass; a Javanese, Thai, Lao or
 * Arabic letter does not. A text with no letters holds nothing to
 * read.
 */
export const latinOnly = (text: string): boolean => {
  let letters = 0
  for (const ch of text) {
    if (/\p{L}/u.test(ch)) {
      if (!/\p{Script=Latin}/u.test(ch)) return false
      letters += 1
    }
  }
  return letters > 0
}

/** Every state to read, from the committed table (read.states), in a
 *  deterministic order — by the record's key. `keyColumn` names the
 *  column the record key rides in (the Library's shelfmark, DREAMSEA's
 *  msid); when the schema declares `filter = "latin"` the round runs
 *  over the rows whose text holds Latin letters only. */
export const states = (
  schema: SchemaDef,
  rows: ReadonlyArray<{ readonly [col: string]: string }>,
  opts: { readonly keyColumn: string }
): Array<State> => {
  const out: Array<State> = []
  for (const r of rows) {
    const key = (r[opts.keyColumn] ?? "").trim()
    if (!stated(key)) continue
    for (const c of schema.classes) {
      const field = c.recordField
      const text = (r[field] ?? "").trim()
      if (text.length === 0) continue
      if (schema.meta?.filter === "latin" && !latinOnly(text)) continue
      if (c.grain === "sentence") {
        splitSentences(text).forEach((part, i) => {
          out.push({ class: c.name, record: key, index: i, text: part })
        })
      } else {
        out.push({ class: c.name, record: key, index: 0, text })
      }
    }
  }
  return out.sort((a, b) =>
    a.record < b.record ? -1 : a.record > b.record ? 1 :
    a.class < b.class ? -1 : a.class > b.class ? 1 :
    a.index - b.index
  )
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
 * field; list fields carry their item type too. A field the schema
 * declares a null threshold for rides it as `null_threshold` — clairic
 * refuses the key on a list and wants a number above zero on a text
 * field (kolofon/004 D12).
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
      : {
          instructions: f.instructions,
          type: "text",
          ...(f.nullThreshold !== undefined ? { null_threshold: f.nullThreshold } : {})
        }
  }
  return { model, state: s.state.text, fields }
}

/** A truthy-but-unstated value check used by the readings gate. */
export const isStatedValue = stated
