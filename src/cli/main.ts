/**
 * The command line. One Effect program, one tree of commands, each
 * command a pure domain call wrapped in the services it needs.
 *
 * stdout carries the program's own answer and nothing else: the
 * logger is turned to stderr so a machine can read stdout.
 */

import { NodeRuntime, NodeServices } from "@effect/platform-node"
import { ChildProcess, ChildProcessSpawner } from "effect/process"
import { Command, Flag } from "effect/cli"
import { Console, Effect, Logger, Option } from "effect"
import { pins } from "../domain/pins.ts"

const VERSION = "0.2.0"

/** The relate binary's own answer. A missing binary is a fact, not a crash. */
const relateVersion = Effect.gen(function*() {
  const spawner = yield* ChildProcessSpawner.ChildProcessSpawner
  const out = yield* spawner
    .string(ChildProcess.make("relate", ["--version"]))
    .pipe(Effect.catch(() => Effect.succeed("")))
  const first = out.split("\n").find((line) => line.trim().length > 0) ?? ""
  return first.trim()
})

const version = Command.make(
  "version",
  { json: Flag.optional(Flag.Boolean("json")) },
  ({ json }) =>
    Effect.gen(function*() {
      const relate = yield* relateVersion
      const answer = {
        kolofon: VERSION,
        relate: relate || "not found on PATH",
        pinned: {
          relate: pins.relate.version,
          effect: pins.effect.version,
          node: pins.node.version
        }
      }
      if (Option.getOrElse(json, () => false)) {
        yield* Console.log(JSON.stringify(answer))
      } else {
        yield* Console.log(`kolofon ${answer.kolofon}`)
        yield* Console.log(`relate   ${answer.relate}`)
        yield* Console.log(
          `pins     relate ${answer.pinned.relate}, effect ${answer.pinned.effect}, node ${answer.pinned.node}`
        )
      }
    })
).pipe(Command.withDescription("The versions this build runs against"))

const kolofon = Command.make("kolofon").pipe(
  Command.withDescription(
    "Kolofon: five open manuscript datasets in one Relate store, with the evidence on every relation."
  ),
  Command.withSubcommands([version])
)

const program = kolofon.pipe(
  Command.run({ version: VERSION }),
  Effect.provide(NodeServices.layer),
  // The program's answer owns stdout; the log goes to stderr.
  Effect.provideService(Logger.LogToStderr, true)
)

NodeRuntime.runMain(program)
