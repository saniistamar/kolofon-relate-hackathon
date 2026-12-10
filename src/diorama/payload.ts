/**
 * The explorer's payload: the store's rows with the digest that
 * proves them, the declared model the lens reads, and the seed the
 * desk opens on. Everything the page shows is computed from the
 * repository's own facts.
 *
 * Deterministic by construction: every collection is sorted, no
 * timestamp, no random order — two builds see the same payload.
 */
import { Schema } from "effect"
import { Effect } from "effect"
import { FileSystem } from "effect"
import { createHash } from "node:crypto"
import { cmpStr, isJsonObject, type Json } from "../domain/json.ts"
import { labelById, parseOntology } from "../domain/ontology.ts"
import { KolofonPaths } from "../platform/paths.ts"
import { Relate, RelateError, type RelateShape } from "../platform/relate.ts"

export class DioramaError extends Schema.TaggedError<DioramaError>()("DioramaError", {
  message: Schema.String
}) {}

export type BuildPayloadError = RelateError | DioramaError

export type BuildPayloadR = Relate | KolofonPaths | FileSystem.FileSystem

/* --- the payload's shape, the page's contract -------------------------- */

export type PropValue = string | number | boolean | null
export type PayloadProps = { readonly [key: string]: PropValue }

export interface PayloadNode {
  readonly label: string
  readonly name: string
  readonly props: PayloadProps
}

export interface PayloadRelation {
  readonly type: string
  readonly fromLabel: string
  readonly from: string
  readonly toLabel: string
  readonly to: string
  readonly props: PayloadProps
}

/** One declared label, as `ontology.yaml` states it. */
export interface PayloadLabel {
  readonly label: string
  readonly description: string
}

/** One declared relation type, with its endpoint labels resolved. */
export interface PayloadRelationType {
  readonly type: string
  readonly from: string
  readonly to: string
  readonly description: string
}

export interface PayloadModel {
  readonly labels: ReadonlyArray<PayloadLabel>
  readonly relations: ReadonlyArray<PayloadRelationType>
}

export interface DioramaPayload {
  readonly meta: {
    readonly name: string
    readonly digest: string
    readonly rows: number
    readonly nodes: number
    readonly relations: number
    readonly model: PayloadModel
    readonly seed: { readonly label: string; readonly name: string }
  }
  readonly nodes: ReadonlyArray<PayloadNode>
  readonly relations: ReadonlyArray<PayloadRelation>
}

/* --- the digest's own statements (src/cli/main.ts NODE_ROWS / REL_ROWS) -- */

/** Keep these verbatim with the digest command's two statements. */
const NODE_ROWS =
  "MATCH (n) RETURN labels(n)[0] AS l, n.name AS name, properties(n) AS p"
const REL_ROWS =
  "MATCH (a)-[r]->(b) RETURN labels(a)[0] AS al, a.name AS an, type(r) AS t, " +
  "labels(b)[0] AS bl, b.name AS bn, properties(r) AS p"

/**
 * Where the explorer opens. A seed, not a focus: the reader can walk
 * from any node to any other; this is only the first door.
 */
const SEED = { label: "Manuscript", name: "Add MS 12277" } as const

/* --- small helpers ------------------------------------------------------ */

/** A filesystem call that fails as a DioramaError naming what it read. */
const orDiorama = (what: string) =>
  <A, E>(effect: Effect.Effect<A, E>): Effect.Effect<A, DioramaError> =>
    Effect.mapError(effect, (e) => new DioramaError({ message: `${what}: ${String(e)}` }))

const parsedJson = (text: string, what: string): Effect.Effect<Json, DioramaError> =>
  Effect.try({
    try: () => JSON.parse(text) as Json,
    catch: (e) => new DioramaError({ message: `${what}: does not parse: ${String(e)}` })
  })

const propValue = (v: Json): PropValue => {
  if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
    return v
  }
  // the engine's property values are flat primitives; a nested value
  // (which never happens today) keeps its JSON text so nothing is lost
  return JSON.stringify(v)
}

const propsOf = (v: Json): PayloadProps => {
  const out: { [key: string]: PropValue } = {}
  if (!isJsonObject(v)) return out
  for (const key of Object.keys(v)) out[key] = propValue(v[key] ?? null)
  return out
}

const rowOfLine = (line: string, what: string): Effect.Effect<{ readonly [k: string]: Json }, DioramaError> =>
  Effect.map(
    parsedJson(line, what),
    (v) => (isJsonObject(v) ? v : {})
  )

const strAt = (row: { readonly [k: string]: Json }, key: string): string => {
  const v = row[key]
  return typeof v === "string" ? v : v === undefined || v === null ? "" : String(v)
}

/* --- the store's rows and the digest, one pass --------------------------- */

interface StoreRows {
  readonly digest: string
  readonly rows: number
  readonly nodes: ReadonlyArray<PayloadNode>
  readonly relations: ReadonlyArray<PayloadRelation>
}

const storeRows = (
  relate: RelateShape,
  store: string
): Effect.Effect<StoreRows, BuildPayloadError> =>
  Effect.gen(function*() {
    const nodeLines = yield* relate.queryLines(store, NODE_ROWS)
    const relLines = yield* relate.queryLines(store, REL_ROWS)
    const sortedNodes = nodeLines.slice().sort(cmpStr)
    const sortedRels = relLines.slice().sort(cmpStr)
    // the digest, the same recipe the `kolofon digest` command runs:
    // sha256 over each statement's sorted engine lines, each with \n
    const h = createHash("sha256")
    for (const lines of [sortedNodes, sortedRels]) {
      for (const line of lines) {
        h.update(line, "utf8")
        h.update("\n", "utf8")
      }
    }
    const nodes: Array<PayloadNode> = []
    for (const line of sortedNodes) {
      const row = yield* rowOfLine(line, "the store's node rows")
      nodes.push({ label: strAt(row, "l"), name: strAt(row, "name"), props: propsOf(row["p"] ?? null) })
    }
    const relations: Array<PayloadRelation> = []
    for (const line of sortedRels) {
      const row = yield* rowOfLine(line, "the store's relation rows")
      relations.push({
        type: strAt(row, "t"),
        fromLabel: strAt(row, "al"),
        from: strAt(row, "an"),
        toLabel: strAt(row, "bl"),
        to: strAt(row, "bn"),
        props: propsOf(row["p"] ?? null)
      })
    }
    return { digest: h.digest("hex"), rows: sortedNodes.length + sortedRels.length, nodes, relations }
  })

/* --- the declared model, out of ontology.yaml ----------------------------- */

/**
 * The declared labels and relation types, with their endpoint labels
 * resolved and their descriptions kept. The explorer's filter chips
 * read this, so the page follows the model rather than a copy of it.
 */
const modelOf = (
  fs: FileSystem.FileSystem,
  root: string
): Effect.Effect<PayloadModel, DioramaError> =>
  Effect.gen(function*() {
    const file = `${root}/ontology.yaml`
    const text = yield* fs.readFileString(file).pipe(orDiorama(`read ${file}`))
    const { parsed, failures } = parseOntology(text)
    if (parsed === undefined) {
      return yield* new DioramaError({ message: `${file}: ${failures.join("; ")}` })
    }
    const doc = parsed.doc
    const idToLabel = labelById(doc)
    const labels = Object.values(doc.nodes)
      .map((node) => ({ label: node.label, description: node.description }))
      .sort((a, b) => cmpStr(a.label, b.label))
    const relations = Object.values(doc.relationships)
      .map((rel) => ({
        type: rel.type,
        from: idToLabel[rel.from] ?? rel.from,
        to: idToLabel[rel.to] ?? rel.to,
        description: rel.description
      }))
      .sort((a, b) => cmpStr(a.type, b.type))
    return { labels, relations }
  })

/* --- the payload ---------------------------------------------------------- */

export const buildPayload = (): Effect.Effect<DioramaPayload, BuildPayloadError, BuildPayloadR> =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const paths = yield* KolofonPaths
    const fs = yield* FileSystem.FileSystem
    const root = paths.root.replace(/[\\/]+$/, "")

    const store = yield* storeRows(relate, paths.store)
    const model = yield* modelOf(fs, root)

    return {
      meta: {
        name: "Kolofon",
        digest: store.digest,
        rows: store.rows,
        nodes: store.nodes.length,
        relations: store.relations.length,
        model,
        seed: { label: SEED.label, name: SEED.name }
      },
      nodes: store.nodes,
      relations: store.relations
    }
  })
