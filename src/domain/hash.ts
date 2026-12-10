/**
 * The hashes the contract names: the schema hash that keys the read
 * cache, the state hash that binds a cache line to its text.
 */
import { Digest } from "effect/crypto"
import { Effect } from "effect"

const hex = (bytes: Uint8Array): string =>
  Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")

export const sha256Bytes = (
  bytes: Uint8Array
): Effect.Effect<string, never, Digest.Digest> =>
  Effect.gen(function*() {
    const d = yield* Digest.Digest
    const out = yield* d.digest(Digest.sha256, bytes)
    return hex(out)
  })

export const sha256Hex = (
  text: string
): Effect.Effect<string, never, Digest.Digest> =>
  sha256Bytes(new TextEncoder().encode(text))

/** config.schema_hash: the first 16 hex digits of sha256(schema.toml). */
export const schemaHash = (
  bytes: Uint8Array
): Effect.Effect<string, never, Digest.Digest> =>
  Effect.map(sha256Bytes(bytes), (h) => h.slice(0, 16))

/** read.state_hash: the first 12 hex digits of sha256(state text). */
export const stateHash = (
  text: string
): Effect.Effect<string, never, Digest.Digest> =>
  Effect.map(sha256Hex(text), (h) => h.slice(0, 12))
