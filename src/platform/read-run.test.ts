/**
 * The read step, against a stub extraction endpoint: the stub server
 * tests from tests/test_read.py, ported. The stub is an HttpClient
 * layer, so no socket is opened; the cache, the resumability and the
 * scrubbing are the real thing, in a temp KOLOFON_ROOT.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest"
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync, mkdirSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { fileURLToPath } from "node:url"
import { Effect, Layer } from "effect"
import { Digest } from "effect/crypto"
import { HttpClient, HttpClientRequest, HttpClientResponse } from "effect/http"
import { NodeServices } from "@effect/platform-node"
import { readAllImpl } from "./read-run.ts"
import { KolofonPaths, MODEL } from "./paths.ts"

const repoRoot = new URL("../../", import.meta.url)
const repoPath = (name: string) =>
  fileURLToPath(new URL(name, repoRoot))

// the stub endpoint's canned answers (the Python test's answers)
const ANSWERS = {
  verb: { value: "Presented", span: [0, 10], p_null: 0.01, confidence: 0.97 },
  to_party: { value: "John Crawfurd", span: [14, 27], p_null: 0.02, confidence: 0.95 }
}

const stub = {
  calls: 0,
  bodies: new Array<{ model: string; state: string; fields: Record<string, unknown> }>(),
  truncated: false
}

const stubResponse = (model: string): string =>
  JSON.stringify({
    model,
    answers: ANSWERS,
    truncated: stub.truncated,
    // provider account metadata that must never reach the cache
    user_id: "acct-12345",
    account_id: "org-9876",
    accounts: { user_id: "nested-1" }
  })

const StubClient: Layer.Layer<HttpClient.HttpClient> = Layer.succeed(
  HttpClient.HttpClient,
  HttpClient.make((request: HttpClientRequest.HttpClientRequest) =>
    Effect.gen(function*() {
      stub.calls += 1
      // the request body is the JSON we sent in read-run
      const body = JSON.parse(
        new TextDecoder().decode((request.body as HttpBodyBytes).body)
      ) as { model: string; state: string; fields: Record<string, unknown> }
      stub.bodies.push(body)
      const response = new Response(stubResponse(body.model), {
        status: 200,
        headers: { "content-type": "application/json" }
      })
      return HttpClientResponse.fromWeb(request, response)
    })
  )
)

// the Uint8Array variant of HttpBody, which read-run always sends
interface HttpBodyBytes {
  readonly _tag: "Uint8Array"
  readonly body: Uint8Array
}

let root = ""
const cachePath = () =>
  join(root, "data", "calls", "dbdcfb4f481cd5c2.jsonl")

const writeFixture = (): void => {
  root = mkdtempSync(join(tmpdir(), "kolofon-read-test-"))
  const norm = join(root, "data", "normalized")
  mkdirSync(norm, { recursive: true })
  const csv = [
    "shelfmark,custodial_history,source_of_acquisition,scope_and_content",
    'Add MS 1,"Presented to John Crawfurd by the Raja, 1814. ' +
    'Bought at auction, 1842.","Presented to John Crawfurd by the Raja ' +
    'of Buleleng, 1814.","A Balinese text. It cites Add MS 2."'
  ].join("\n") + "\n"
  writeFileSync(join(norm, "bl_record.csv"), csv)
  writeFileSync(
    join(root, "schema.toml"),
    readFileSync(repoPath("schema.toml"))
  )
}

const runRead = () =>
  Effect.runPromiseExit(
    readAllImpl({}).pipe(
      Effect.provide(Layer.mergeAll(
        NodeServices.layer,
        Digest.layerWebCrypto,
        StubClient,
        KolofonPaths.forRoot(root)
      ))
    )
  )

let savedKey: string | undefined

beforeEach(() => {
  writeFixture()
  stub.calls = 0
  stub.bodies = []
  stub.truncated = false
  savedKey = process.env["OPENROUTER_API_KEY"]
})

afterEach(() => {
  if (savedKey === undefined) delete process.env["OPENROUTER_API_KEY"]
  else process.env["OPENROUTER_API_KEY"] = savedKey
  rmSync(root, { recursive: true, force: true })
})

describe("the read step", () => {
  it("stops without the key and makes no call", async () => {
    delete process.env["OPENROUTER_API_KEY"]
    const result = await runRead()
    expect(result._tag).toBe("Failure")
    if (result._tag === "Failure") {
      const message = `${result.cause}`
      expect(message).toContain("OPENROUTER_API_KEY")
    }
    expect(stub.calls).toBe(0)
    expect(existsSync(cachePath())).toBe(false)
  })

  it("caches the request, the response and the hash: 4 states, 4 calls", async () => {
    process.env["OPENROUTER_API_KEY"] = "test-key"
    const result = await runRead()
    expect(result._tag).toBe("Success")
    const lines = readFileSync(cachePath(), "utf8")
      .split("\n")
      .filter((l) => l.trim().length > 0)
      .map((l) => JSON.parse(l) as Record<string, unknown>)
    expect(lines.length).toBe(4)
    for (const l of lines) {
      const request = l["request"] as Record<string, unknown>
      expect(request["model"]).toBe(MODEL)
      expect(l["status"]).toBe(200)
      expect("key" in l).toBe(true)
      expect("response" in l).toBe(true)
      expect("state" in request).toBe(true)
    }
    const models = new Set(stub.bodies.map((b) => b.model))
    expect(models).toEqual(new Set([MODEL]))
    const sentFields = new Set(stub.bodies.flatMap((b) => Object.keys(b.fields)))
    expect(sentFields.has("verb")).toBe(true)
    expect(sentFields.has("copied_by")).toBe(true)
    expect(sentFields.has("cited_shelfmarks")).toBe(true)
    expect(stub.calls).toBe(4)
  })

  it("makes no call on a rerun with the cache present", async () => {
    process.env["OPENROUTER_API_KEY"] = "test-key"
    const first = await runRead()
    expect(first._tag).toBe("Success")
    expect(stub.calls).toBe(4)
    const second = await runRead()
    expect(second._tag).toBe("Success")
    if (second._tag === "Success") {
      expect(second.value.todo).toBe(0)
    }
    expect(stub.calls).toBe(4) // unchanged
  })

  it("takes a truncated read again, then wins", async () => {
    process.env["OPENROUTER_API_KEY"] = "test-key"
    stub.truncated = true
    const first = await runRead()
    expect(first._tag).toBe("Failure")
    expect(stub.calls).toBe(4)
    const callsAfterTruncated = stub.calls
    stub.truncated = false
    const second = await runRead()
    expect(second._tag).toBe("Success")
    // every truncated state was taken again, then won
    expect(stub.calls).toBe(callsAfterTruncated * 2)
    const lines = readFileSync(cachePath(), "utf8")
      .split("\n")
      .filter((l) => l.trim().length > 0)
      .map((l) => JSON.parse(l) as { response: { truncated: boolean } })
    expect(lines.some((l) => l.response.truncated === false)).toBe(true)
  })

  it("writes no provider account metadata into the cache", async () => {
    process.env["OPENROUTER_API_KEY"] = "test-key"
    await runRead()
    const text = readFileSync(cachePath(), "utf8")
    expect(text.includes("user_id")).toBe(false)
    expect(text.includes("acct-12345")).toBe(false)
    expect(text.includes("ReadFailed")).toBe(false)
  })

  it("fails with ReadFailed when every read is truncated", async () => {
    process.env["OPENROUTER_API_KEY"] = "test-key"
    stub.truncated = true
    const result = await runRead()
    expect(result._tag).toBe("Failure")
    if (result._tag === "Failure") {
      const message = `${result.cause}`
      expect(message).toContain("ReadFailed")
      expect(message).toContain("4 failed")
    }
  })
})
