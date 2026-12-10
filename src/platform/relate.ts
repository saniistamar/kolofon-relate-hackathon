/**
 * The relate binary as a service. Every statement feeds on stdin
 * (Windows quoting is a trap), every read passes --read-only and
 * --max-rows 0, and the envelope's `truncated` flag is checked — a
 * capped answer is an error, never a silent short answer.
 *
 * The binary is refused when it is not the pinned 1.6.0.
 */
import { ChildProcess, ChildProcessSpawner } from "effect/process"
import { Schema } from "effect"
import { Context, Effect, Layer, Stream } from "effect"
import { pins } from "../domain/pins.ts"
import type { Json } from "../domain/json.ts"

export class RelateError extends Schema.TaggedError<RelateError>()("RelateError", {
  message: Schema.String
}) {}

export interface RunResult {
  readonly code: number
  readonly stdout: string
  readonly stderr: string
}

/** What the engine names it does not recognise, in its own words. */
export interface RelateNotification {
  readonly code?: string
  readonly severity?: string
  readonly category?: string
  readonly title?: string
  readonly description?: string
}

export interface Envelope {
  readonly columns: ReadonlyArray<string>
  readonly rows: ReadonlyArray<{ readonly [k: string]: Json }>
  readonly truncated: boolean
  readonly notifications?: ReadonlyArray<RelateNotification>
  readonly timings?: { readonly elapsed_ms?: number }
}

export interface ImportReport {
  readonly nodes_by_label: { readonly [label: string]: number }
  readonly relationships_by_type: { readonly [rel: string]: number }
  readonly rejected_total: number
}

export interface RelateShape {
  /** `Relate v1.6.0`, or a typed refusal when the binary is wrong. */
  readonly assertVersion: Effect.Effect<string, RelateError>
  /** One statement, --mode jsonl --max-rows 0: the engine's own lines. */
  readonly queryLines: (
    store: string,
    statement: string
  ) => Effect.Effect<Array<string>, RelateError>
  /** One statement, --mode envelope --max-rows 0, truncated checked. */
  readonly queryEnvelope: (
    store: string,
    statement: string
  ) => Effect.Effect<Envelope, RelateError>
  /** The plan only: `EXPLAIN <statement>` with its notifications. The
   * lint reads it before a statement ever runs. */
  readonly explainEnvelope: (
    store: string,
    statement: string
  ) => Effect.Effect<Envelope, RelateError>
  /** One writable batch (no --read-only): the statement on stdin, the
   * ontology preview on; the engine checkpoints when the run exits. */
  readonly writeEnvelope: (
    store: string,
    script: string,
    extraArgs?: ReadonlyArray<string>
  ) => Effect.Effect<Envelope, RelateError>
  /** One read with the ontology preview on: the db.ontology.* calls. */
  readonly ontologyEnvelope: (
    store: string,
    statement: string
  ) => Effect.Effect<Envelope, RelateError>
  /** One import pass; the store must not exist when this runs. */
  readonly importStore: (
    store: string,
    nodeArgs: ReadonlyArray<string>,
    relArgs: ReadonlyArray<string>
  ) => Effect.Effect<ImportReport, RelateError>
  /** Any command, captured. For git and the rest. */
  readonly runCaptured: (
    command: string,
    args: ReadonlyArray<string>
  ) => Effect.Effect<RunResult, RelateError>
}

const queryArgs = (store: string, mode: string): Array<string> => [
  "query",
  "--database",
  store,
  "--read-only",
  "--mode",
  mode,
  "--max-rows",
  "0",
  "--timeout",
  "10m"
]

const writeArgs = (store: string, extra?: ReadonlyArray<string>): Array<string> => [
  "query",
  "--database",
  store,
  "--mode",
  "envelope",
  "--max-rows",
  "0",
  "--timeout",
  "10m",
  ...(extra ?? [])
]

/** The db.ontology.* family is preview-gated (relate ADR-0378). */
const ONTOLOGY_ENV = { RELATE_PREVIEW: "ontology" } as const

export class Relate extends Context.Service<Relate, RelateShape>()("kolofon/relate") {
  static readonly layer: Layer.Layer<Relate, never, ChildProcessSpawner.ChildProcessSpawner> =
    Layer.effect(
      Relate,
      Effect.gen(function*() {
        const spawner = yield* ChildProcessSpawner.ChildProcessSpawner

        const run = (
          command: string,
          args: ReadonlyArray<string>,
          stdinText?: string,
          env?: Readonly<Record<string, string>>
        ): Effect.Effect<RunResult, RelateError> =>
          Effect.gen(function*() {
            const cmd = stdinText === undefined
              ? ChildProcess.make(command, [...args], env === undefined
                ? undefined
                : { env: { ...env }, extendEnv: true })
              : ChildProcess.make(command, [...args], {
                stdin: Stream.make(`${stdinText}\n`).pipe(Stream.encodeText),
                ...(env === undefined ? {} : { env: { ...env }, extendEnv: true })
              })
            const handle = yield* spawner.spawn(cmd)
              .pipe(Effect.mapError((e) => new RelateError({ message: `${e}` })))
            const collect = (
              stream: Stream.Stream<Uint8Array, unknown>
            ): Effect.Effect<string, RelateError> =>
              stream.pipe(
                Stream.decodeText(),
                Stream.splitLines,
                Stream.runCollect,
                Effect.map((chunks) => Array.from(chunks).join("\n")),
                Effect.mapError((e) => new RelateError({ message: `${e}` }))
              )
            const collected = yield* Effect.all(
              [collect(handle.stdout), collect(handle.stderr)],
              { concurrency: 2 }
            )
            const code = yield* handle.exitCode.pipe(
              Effect.mapError((e) => new RelateError({ message: `${e}` }))
            )
            return { code, stdout: collected[0]!, stderr: collected[1]! }
          }).pipe(Effect.scoped)

        const runOrFail = (
          command: string,
          args: ReadonlyArray<string>,
          stdinText?: string,
          env?: Readonly<Record<string, string>>
        ): Effect.Effect<RunResult, RelateError> =>
          Effect.flatMap(run(command, args, stdinText, env), (r) =>
            r.code !== 0
              ? Effect.fail(new RelateError({
                message: `${command} exit ${r.code}: ${r.stderr.slice(0, 400)}`
              }))
              : Effect.succeed(r))

        const envelopeOf = (r: RunResult): Envelope | undefined => {
          let parsed: unknown
          try {
            parsed = JSON.parse(r.stdout)
          } catch {
            return undefined
          }
          return parsed as Envelope
        }

        const parseEnvelope = (
          r: RunResult,
          statement: string
        ): Effect.Effect<Envelope, RelateError> => {
          const env = envelopeOf(r)
          if (env === undefined) {
            return Effect.fail(new RelateError({
              message: `relate envelope unparseable: ${r.stdout.slice(0, 200)}`
            }))
          }
          if (env.truncated === true) {
            return Effect.fail(new RelateError({
              message: `relate truncated the answer: ${statement.slice(0, 120)}`
            }))
          }
          return Effect.succeed(env)
        }

        const version: Effect.Effect<string, RelateError> = Effect.map(
          run("relate", ["--version"]),
          (r) => r.stdout.split("\n").find((line) => line.trim().length > 0)?.trim() ?? ""
        )

        const relate: RelateShape = {
          assertVersion: Effect.flatMap(version, (v) =>
            v === `Relate v${pins.relate.version}`
              ? Effect.succeed(v)
              : Effect.fail(new RelateError({
                message:
                  `relate is ${v || "missing"}; this build is pinned to ` +
                  `Relate v${pins.relate.version} — refusing to run`
              }))),

          queryLines: (store, statement) =>
            Effect.flatMap(
              runOrFail("relate", queryArgs(store, "jsonl"), statement),
              (r) => {
                const lines: Array<string> = []
                for (const line of r.stdout.split("\n")) {
                  if (line.trim().length === 0) continue
                  let parsed: unknown
                  try {
                    parsed = JSON.parse(line)
                  } catch {
                    return Effect.fail(new RelateError({
                      message: `relate jsonl unparseable: ${line.slice(0, 200)}`
                    }))
                  }
                  const obj = parsed as { [k: string]: unknown }
                  if ("rowCap" in obj || "error" in obj) {
                    return Effect.fail(new RelateError({
                      message: `relate answered short or failed: ${line.slice(0, 200)}`
                    }))
                  }
                  lines.push(line)
                }
                return Effect.succeed(lines)
              }),

          queryEnvelope: (store, statement) =>
            Effect.flatMap(
              runOrFail("relate", queryArgs(store, "envelope"), statement),
              (r) => parseEnvelope(r, statement)
            ),

          explainEnvelope: (store, statement) =>
            Effect.flatMap(
              runOrFail(
                "relate",
                queryArgs(store, "envelope"),
                `EXPLAIN ${statement}`
              ),
              (r) => parseEnvelope(r, statement)
            ),

          writeEnvelope: (store, script, extraArgs) =>
            Effect.flatMap(
              runOrFail(
                "relate",
                writeArgs(store, extraArgs),
                script,
                ONTOLOGY_ENV
              ),
              (r) => parseEnvelope(r, script)
            ),

          ontologyEnvelope: (store, statement) =>
            Effect.flatMap(
              runOrFail(
                "relate",
                queryArgs(store, "envelope"),
                statement,
                ONTOLOGY_ENV
              ),
              (r) => parseEnvelope(r, statement)
            ),

          importStore: (store, nodeArgs, relArgs) =>
            Effect.flatMap(
              runOrFail("relate", [
                "import",
                "--database",
                store,
                "--json",
                ...nodeArgs,
                ...relArgs
              ]),
              (r) => {
                let parsed: unknown
                try {
                  parsed = JSON.parse(r.stdout + r.stderr)
                } catch {
                  return Effect.fail(new RelateError({
                    message: `import report unparseable: ${(r.stdout + r.stderr).slice(0, 200)}`
                  }))
                }
                const rep = parsed as {
                  nodes_by_label?: { [k: string]: number }
                  relationships_by_type?: { [k: string]: number }
                  rejected?: { total?: number }
                }
                return Effect.succeed({
                  nodes_by_label: rep.nodes_by_label ?? {},
                  relationships_by_type: rep.relationships_by_type ?? {},
                  rejected_total: rep.rejected?.total ?? -1
                })
              }),

          runCaptured: (command, args) => run(command, args)
        }
        return Relate.of(relate)
      })
    )
}
