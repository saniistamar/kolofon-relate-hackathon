/**
 * The schema contract, proved against the Python package's values:
 * the hash that keys the paid cache, the pinned model, the three
 * classes, the sentence split.
 */
import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import { Effect } from "effect"
import { Digest } from "effect/crypto"
import { parseSchema, splitSentences, stated } from "./schema.ts"
import { schemaHash } from "./hash.ts"

const root = new URL("../../", import.meta.url)
const tomlPath = fileURLToPath(new URL("schema.toml", root))
const bytes = readFileSync(tomlPath)

describe("the read schema", () => {
  it("hashes to the committed cache's key", async () => {
    const h = await Effect.runPromise(
      Effect.provide(schemaHash(new Uint8Array(bytes)), Digest.layerWebCrypto)
    )
    expect(h).toBe("dbdcfb4f481cd5c2")
  })

  it("parses the pinned model and three classes, sorted", () => {
    const { schema, failures } = parseSchema(bytes.toString("utf8"))
    expect(failures).toEqual([])
    expect(schema.model).toBe("cloudflare/clairic-20261029")
    expect(schema.classes.map((c) => c.name)).toEqual([
      "acquisition",
      "content",
      "custody"
    ])
    const count = (name: string) =>
      schema.classes.find((c) => c.name === name)?.fields.length
    expect(count("custody")).toBe(5)
    expect(count("acquisition")).toBe(5)
    expect(count("content")).toBe(10)
    expect(
      schema.classes.find((c) => c.name === "content")?.grain
    ).toBe("record")
    expect(
      schema.classes.find((c) => c.name === "custody")?.grain
    ).toBe("sentence")
  })

  it("refuses a field type that is not text or a list of text", () => {
    const { failures } = parseSchema(
      [
        "[model]",
        'name = "m"',
        "[classes.c]",
        'record_field = "f"',
        'grain = "record"',
        'instructions = "i"',
        "[classes.c.fields.x]",
        'type = "number"',
        'instructions = "i"'
      ].join("\n")
    )
    expect(failures.some((f) => f.includes("c.x: type"))).toBe(true)
  })

  it("splits a state at a terminal followed by a capital", () => {
    expect(
      splitSentences(
        "Presented to John Crawfurd by the Raja, 1814. Bought at auction, 1842."
      )
    ).toEqual([
      "Presented to John Crawfurd by the Raja, 1814.",
      "Bought at auction, 1842."
    ])
    expect(splitSentences("no terminal here")).toEqual(["no terminal here"])
    expect(splitSentences("")).toEqual([])
  })

  it("reads Anonymous and empty as not stated", () => {
    expect(stated("Anonymous")).toBe(false)
    expect(stated("  ")).toBe(false)
    expect(stated("n/a")).toBe(false)
    expect(stated("-")).toBe(false)
    expect(stated("none")).toBe(false)
    expect(stated("John Crawfurd")).toBe(true)
  })
})
