/**
 * The store queries the commands share: the digest's two statements
 * and the row counts. Every read passes through the one relate
 * service, read-only, with the envelope's `truncated` flag checked.
 */
import { Effect } from "effect"
import { createHash } from "node:crypto"
import { cmpStr, type Json } from "../domain/json.ts"
import type { RelateShape, RelateError } from "../platform/relate.ts"

export const NODE_ROWS =
  "MATCH (n) RETURN labels(n)[0] AS l, n.name AS name, properties(n) AS p"
export const REL_ROWS =
  "MATCH (a)-[r]->(b) RETURN labels(a)[0] AS al, a.name AS an, type(r) AS t, " +
  "labels(b)[0] AS bl, b.name AS bn, properties(r) AS p"

export interface DigestResult {
  readonly hash: string
  readonly count: number
  /** the engine's own jsonl lines, sorted per statement */
  readonly nodeLines: Array<string>
  readonly relLines: Array<string>
}

/** Hash the store's engine text; the statements concatenate. */
export const digestOf = (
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

export const countFromEnvelope = (
  rows: ReadonlyArray<{ readonly [k: string]: Json }>
): number | undefined => {
  const first = rows[0]
  if (first === undefined) return undefined
  const v = first["c"]
  return typeof v === "number" ? v : undefined
}

export const storeCount = (
  relate: RelateShape,
  store: string,
  statement: string
): Effect.Effect<number | undefined, RelateError> =>
  Effect.map(relate.queryEnvelope(store, statement), (env) =>
    countFromEnvelope(env.rows))

/** Counts grouped by one key: label, type, heuristic. */
export const storeGroupCounts = (
  relate: RelateShape,
  store: string,
  statement: string
): Effect.Effect<Record<string, number>, RelateError> =>
  Effect.map(relate.queryEnvelope(store, statement), (env) => {
    const out: Record<string, number> = {}
    for (const row of env.rows) {
      const k = row["k"]
      const c = row["c"]
      if (typeof k === "string" && typeof c === "number") out[k] = c
    }
    return out
  })
