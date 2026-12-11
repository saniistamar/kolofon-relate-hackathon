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

  it("parses the meta table and the null threshold of the colophon schema", () => {
    const colophon = readFileSync(
      fileURLToPath(new URL("schema-colophon.toml", root)),
      "utf8"
    )
    const { schema, failures } = parseSchema(colophon)
    expect(failures).toEqual([])
    expect(schema.model).toBe("cloudflare/clairic")
    expect(schema.meta).toEqual({
      dataset: "dreamsea",
      table: "dreamsea_detail",
      key: "msid",
      filter: "latin"
    })
    expect(schema.classes.map((c) => c.name)).toEqual(["colophon"])
    const fields = schema.classes[0]!.fields
    expect(fields.map((f) => f.name)).toEqual(["act_of_copying", "checker", "signature"])
    for (const f of fields) {
      expect(f.type).toBe("text")
      // the endpoint refused the key on these fields, so the schema
      // declares none and the request carries none
      expect(f.nullThreshold).toBeUndefined()
    }
  })

  it("refuses a null threshold that is not a number above zero, or sits on a list", () => {
    const base = [
      "[model]",
      'name = "m"',
      "[classes.c]",
      'record_field = "f"',
      'grain = "record"',
      'instructions = "i"',
      "[classes.c.fields.x]",
      'instructions = "i"'
    ]
    const zero = parseSchema([...base, 'null_threshold = "0"'].join("\n"))
    expect(zero.failures.some((f) => f.includes("null_threshold"))).toBe(true)
    const list = parseSchema(
      [...base, 'type = "list"', 'items = "text"', 'null_threshold = "0.5"'].join("\n")
    )
    expect(list.failures.some((f) => f.includes("null_threshold takes no list"))).toBe(true)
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
