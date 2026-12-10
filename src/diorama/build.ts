/**
 * The assembly: one `diorama.html` at the repository root, built from
 * the page template's five markers. The page's runtime is bundled with
 * esbuild (readable, not minified); the engine's wasm and the payload
 * travel as gzipped base64 in the two inline blocks; the fonts ride as
 * data: URLs.
 *
 * Deterministic: the payload is sorted, the gzip runs at a fixed
 * level, nothing carries a time or a machine — two builds, same bytes.
 *
 * Run: `node dist/diorama/build.js` (the `mise run diorama` task, once
 * the `kolofon diorama` subcommand is wired, calls the same
 * buildDiorama program through the CLI).
 */
import { build as esbuildBuild } from "esbuild"
import { gzipSync } from "node:zlib"
import { pathToFileURL } from "node:url"
import { NodeRuntime, NodeServices } from "@effect/platform-node"
import { Console, Effect, Layer, Logger } from "effect"
import { FileSystem } from "effect"
import { KolofonPaths } from "../platform/paths.ts"
import { Relate } from "../platform/relate.ts"
import {
  buildPayload,
  DioramaError,
  type BuildPayloadError,
  type DioramaPayload
} from "./payload.ts"

export type BuildDioramaError = BuildPayloadError

export type BuildDioramaR = FileSystem.FileSystem | KolofonPaths | Relate

const FONT_FACES: ReadonlyArray<{
  readonly file: string
  readonly family: string
  readonly weight: number
}> = [
  { file: "@fontsource/barlow/files/barlow-latin-400-normal.woff2", family: "Barlow", weight: 400 },
  { file: "@fontsource/barlow/files/barlow-latin-500-normal.woff2", family: "Barlow", weight: 500 },
  { file: "@fontsource/barlow/files/barlow-latin-600-normal.woff2", family: "Barlow", weight: 600 },
  { file: "@fontsource/barlow/files/barlow-latin-700-normal.woff2", family: "Barlow", weight: 700 },
  { file: "@fontsource/barlow-condensed/files/barlow-condensed-latin-400-normal.woff2", family: "Barlow Condensed", weight: 400 },
  { file: "@fontsource/barlow-condensed/files/barlow-condensed-latin-500-normal.woff2", family: "Barlow Condensed", weight: 500 },
  { file: "@fontsource/barlow-condensed/files/barlow-condensed-latin-600-normal.woff2", family: "Barlow Condensed", weight: 600 },
  { file: "@fontsource/barlow-condensed/files/barlow-condensed-latin-700-normal.woff2", family: "Barlow Condensed", weight: 700 },
  { file: "@fontsource/courier-prime/files/courier-prime-latin-400-normal.woff2", family: "Courier Prime", weight: 400 },
  { file: "@fontsource/courier-prime/files/courier-prime-latin-700-normal.woff2", family: "Courier Prime", weight: 700 }
]

const fontCss = (
  fs: FileSystem.FileSystem,
  root: string
): Effect.Effect<string, DioramaError> =>
  Effect.gen(function*() {
    const rules: Array<string> = []
    for (const face of FONT_FACES) {
      const file = `${root}/node_modules/${face.file}`
      const bytes = yield* fs.readFile(file).pipe(
        Effect.mapError((e) => new DioramaError({ message: `read ${face.file}: ${String(e)}` }))
      )
      rules.push(
        `@font-face{font-family:"${face.family}";font-style:normal;font-weight:${face.weight};` +
          `src:url(data:font/woff2;base64,${Buffer.from(bytes).toString("base64")}) format("woff2");` +
          `font-display:swap}`
      )
    }
    return rules.join("\n")
  })

const pageScript = (root: string): Effect.Effect<string, DioramaError> =>
  Effect.tryPromise({
    try: async () => {
      const result = await esbuildBuild({
        entryPoints: [`${root}/src/diorama/page/main.ts`],
        bundle: true,
        format: "esm",
        target: "es2022",
        platform: "browser",
        minify: false,
        sourcemap: false,
        write: false,
        legalComments: "none",
        charset: "utf8",
        logLevel: "silent",
        // the glue names relate_bg.wasm through import.meta.url; the page
        // hands the bytes to init() itself, so that path never runs and
        // the bundler must not emit the file
        loader: { ".wasm": "empty" }
      })
      const out = result.outputFiles?.[0]
      if (out === undefined) throw new Error("esbuild produced no output")
      return out.text
    },
    catch: (e) => new DioramaError({ message: `esbuild: ${String(e)}` })
  })

const gzBase64 = (data: Buffer | Uint8Array): string =>
  gzipSync(data, { level: 9 }).toString("base64")

/** Replace one marker; a marker found zero or several times is a bug. */
const replaceMarker = (text: string, markers: ReadonlyArray<string>, value: string, what: string): string => {
  let count = 0
  let out = text
  for (const marker of markers) {
    const parts = out.split(marker)
    count += parts.length - 1
    out = parts.join(value)
  }
  if (count !== 1) {
    throw new DioramaError({ message: `template: the ${what} marker appears ${count} times, expected once` })
  }
  return out
}

const assemble = (
  template: string,
  parts: {
    readonly fonts: string
    readonly style: string
    readonly script: string
    readonly wasm: string
    readonly payload: string
  }
): string => {
  let html = template
  // the head carries the marker as an HTML comment in the current
  // template; accept the JS-comment spelling too
  html = replaceMarker(html, ["<!--FONTS-->", "/*FONTS*/"], parts.fonts, "fonts")
  html = replaceMarker(html, ["/*STYLE*/"], parts.style, "style")
  html = replaceMarker(html, ["/*WASM*/"], parts.wasm, "wasm")
  html = replaceMarker(html, ["/*PAYLOAD*/"], parts.payload, "payload")
  html = replaceMarker(html, ["/*SCRIPT*/"], parts.script, "script")
  return html
}

export const buildDiorama = (): Effect.Effect<void, BuildDioramaError, BuildDioramaR> =>
  Effect.gen(function*() {
    const paths = yield* KolofonPaths
    const fs = yield* FileSystem.FileSystem
    const root = paths.root.replace(/[\\/]+$/, "")

    const payload: DioramaPayload = yield* buildPayload()
    const template = yield* fs
      .readFileString(`${root}/src/diorama/page/index.html`)
      .pipe(Effect.mapError((e) => new DioramaError({ message: `read the template: ${String(e)}` })))
    const style = yield* fs
      .readFileString(`${root}/src/diorama/page/style.css`)
      .pipe(Effect.mapError((e) => new DioramaError({ message: `read style.css: ${String(e)}` })))
    const fonts = yield* fontCss(fs, root)
    const script = yield* pageScript(root)
    const wasmBytes = yield* fs.readFile(`${root}/node_modules/@relate/relate-wasm/relate_bg.wasm`).pipe(
      Effect.mapError((e) => new DioramaError({ message: `read relate_bg.wasm: ${String(e)}` }))
    )

    const wasm = gzBase64(wasmBytes)
    const payloadText = JSON.stringify(payload)
    const payloadB64 = gzBase64(Buffer.from(payloadText, "utf8"))

    const html = yield* Effect.try({
      try: () => assemble(template, { fonts, style, script, wasm: wasm, payload: payloadB64 }),
      catch: (e) =>
        e instanceof DioramaError ? e : new DioramaError({ message: `assemble: ${String(e)}` })
    })

    yield* fs.writeFileString(`${root}/diorama.html`, html).pipe(
      Effect.mapError((e) => new DioramaError({ message: `write diorama.html: ${String(e)}` }))
    )
    yield* Console.log(
      `diorama: wrote diorama.html (${(Buffer.byteLength(html, "utf8") / 1048576).toFixed(1)} MB, ` +
        `payload ${payloadText.length} bytes raw, ${wasm.length}+${payloadB64.length} base64 chars)`
    )
  })

/* --- the layer, the same wiring the CLI uses ------------------------------ */

const relateProvided = Relate.layer.pipe(Layer.provide(NodeServices.layer))

export const buildDioramaLayer: Layer.Layer<BuildDioramaR> = Layer.mergeAll(
  NodeServices.layer,
  KolofonPaths.layer,
  relateProvided
)

/* --- the runner: `node dist/diorama/build.js` ----------------------------- */

const isMain =
  process.argv[1] !== undefined && pathToFileURL(process.argv[1]).href === import.meta.url

if (isMain) {
  const program = buildDiorama().pipe(
    Effect.provide(buildDioramaLayer),
    Effect.provideService(Logger.LogToStderr, true)
  )
  NodeRuntime.runMain(program)
}
