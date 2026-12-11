/**
 * Where everything lives, found once: KOLOFON_ROOT moves the whole
 * repository for tests; nothing else may.
 */
import { Context, Effect, Layer } from "effect"

export interface KolofonPathsShape {
  readonly root: string
  readonly data: string
  readonly normalized: string
  readonly calls: string
  readonly decisions: string
  readonly import: string
  readonly store: string
  readonly queries: string
  readonly results: string
  readonly schemaToml: string
  readonly schemaColophonToml: string
  readonly fieldsDoc: string
  readonly ontology: string
  readonly modelDoc: string
  readonly analysis: string
  readonly blocksYaml: string
  readonly outlineDoc: string
}

export const makePaths = (root: string): KolofonPathsShape => ({
  root,
  data: `${root}/data`,
  normalized: `${root}/data/normalized`,
  calls: `${root}/data/calls`,
  decisions: `${root}/data/decisions`,
  import: `${root}/data/import`,
  store: `${root}/kolofon.rl`,
  queries: `${root}/queries`,
  results: `${root}/queries/results`,
  schemaToml: `${root}/schema.toml`,
  schemaColophonToml: `${root}/schema-colophon.toml`,
  fieldsDoc: `${root}/docs/fields.md`,
  ontology: `${root}/ontology.yaml`,
  modelDoc: `${root}/docs/model.md`,
  analysis: `${root}/analysis`,
  blocksYaml: `${root}/analysis/blocks.yaml`,
  outlineDoc: `${root}/docs/outline-check.md`
})

const defaultRoot = (): string => {
  const env = process.env["KOLOFON_ROOT"]
  if (env !== undefined && env.length > 0) return env
  // this file lives at <root>/src/platform or <root>/dist/platform
  return new URL("../../", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")
}

export class KolofonPaths extends Context.Service<KolofonPaths, KolofonPathsShape>()(
  "kolofon/paths"
) {
  static readonly layer: Layer.Layer<KolofonPaths> = Layer.effect(
    KolofonPaths,
    Effect.sync(() => KolofonPaths.of(makePaths(defaultRoot())))
  )

  /** A layer pinned to one root: tests use it, the CLI never does. */
  static readonly forRoot = (root: string): Layer.Layer<KolofonPaths> =>
    Layer.effect(
      KolofonPaths,
      Effect.sync(() => KolofonPaths.of(makePaths(root)))
    )
}

export const apiKey = (): string | undefined => {
  const v = process.env["OPENROUTER_API_KEY"]
  return v === undefined ? undefined : v.trim() === "" ? undefined : v.trim()
}

export const envOr = (name: string, fallback: string): string => {
  const v = process.env[name]
  return v === undefined || v === "" ? fallback : v
}

/** The pinned models and endpoint (kolofon/001 R10, kolofon/004 R15):
 *  schema.toml keeps the first read's pin for its own cache; the
 *  colophon schema pins the slug the extractions guide lists, and its
 *  hash keys its own cache. */
export const MODEL = "cloudflare/clairic-20261029"
export const MODEL_COLOPHON = "cloudflare/clairic"
export const PINNED_MODELS: ReadonlySet<string> = new Set([MODEL, MODEL_COLOPHON])
export const EXTRACT_URL = "https://openrouter.ai/api/alpha/extractions"
export const URL_ENV = "KOLOFON_EXTRACT_URL"
export const KEY_ENV = "OPENROUTER_API_KEY"

export const extractUrl = (): string => envOr(URL_ENV, EXTRACT_URL)
