/**
 * The manifest-driven loader: the twelve tables of the view, read and
 * verified against MANIFEST.json. A tampered table is refused before
 * it reaches the plan.
 */
import { describe, expect, it } from "vitest"
import { createHash } from "node:crypto"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { Effect, Layer } from "effect"
import { NodeServices } from "@effect/platform-node"
import { loadNormalized } from "./loaders.ts"
import { KolofonPaths } from "../platform/paths.ts"

const sha256 = (text: string): string =>
  createHash("sha256").update(text, "utf8").digest("hex")

/** The twelve tables of the view, with the licence of their dataset. */
const TABLES: ReadonlyArray<{ table: string; licence: string; body: string }> = [
  { table: "bl_record", licence: "CC0 1.0", body: "reference,title\nAdd MS 12277,Sastra\n" },
  { table: "bl_field", licence: "CC0 1.0", body: "shelfmark,field,value\n" },
  { table: "dreamsea_listing", licence: "CC BY-NC 4.0", body: "msid,ds_no\n" },
  { table: "dreamsea_detail", licence: "CC BY-NC 4.0", body: "msid,copyist\n" },
  { table: "dreamsea_field_map", licence: "CC BY-NC 4.0", body: "source_label,label\n" },
  { table: "wikisource_index", licence: "CC BY-SA 4.0", body: "title,param_title\n" },
  { table: "wikisource_leaf", licence: "CC BY-SA 4.0", body: "title,text_bytes\n" },
  { table: "wikidata_palmleaf", licence: "CC0", body: "qid,label_en\n" },
  { table: "wikidata_labels", licence: "CC0", body: "qid,label\n" },
  { table: "wikidata_javanese", licence: "CC0", body: "qid,label_en\n" },
  { table: "kb_place", licence: "CC BY 4.0", body: "wikidata_id,label\n" },
  { table: "kb_organisation", licence: "CC BY 4.0", body: "wikidata_id,label\n" }
]

const rowsOf = (body: string): number =>
  body.split("\n").filter((l) => l.length > 0).length - 1

/** A root with the manifest and the twelve tables. The manifest
 *  always records the tables as they stand; a tampered root writes a
 *  different body over one of them, so the manifest and the file
 *  disagree. */
const makeRoot = (tamper: boolean): string => {
  const root = mkdtempSync(join(tmpdir(), "kolofon-loaders-"))
  const norm = join(root, "data", "normalized")
  mkdirSync(norm, { recursive: true })
  const tables: Array<Record<string, string | number>> = []
  for (const t of TABLES) {
    const onDisk = tamper && t.table === "bl_record"
      ? `${t.body}Add MS 12278,Other\n`
      : t.body
    writeFileSync(join(norm, `${t.table}.csv`), onDisk)
    tables.push({
      table: t.table,
      file: `${t.table}.csv`,
      rows: rowsOf(t.body),
      sha256: sha256(t.body),
      licence: t.licence
    })
  }
  writeFileSync(
    join(norm, "MANIFEST.json"),
    JSON.stringify({ datasets: [], tables })
  )
  return root
}

const run = (root: string) =>
  Effect.runPromiseExit(
    loadNormalized.pipe(
      Effect.provide(
        Layer.mergeAll(NodeServices.layer, KolofonPaths.forRoot(root))
      )
    )
  )

describe("the normalized loader", () => {
  it("reads the tables the manifest declares", async () => {
    const root = makeRoot(false)
    try {
      const result = await run(root)
      expect(result._tag).toBe("Success")
      if (result._tag === "Success") {
        const tables = result.value.tables
        expect(tables.map((t) => t.table)).toEqual(TABLES.map((t) => t.table))
        expect(tables[0]!.dataset).toBe("british-library")
        expect(tables[0]!.columns).toEqual(["reference", "title"])
        expect(tables[0]!.rows.length).toBe(1)
        expect(result.value.datasets.map((d) => d.name)).toEqual([
          "british-library",
          "dreamsea",
          "wikisource",
          "wikidata",
          "kb-gazetteer"
        ])
      }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })

  it("refuses a table the manifest does not agree with", async () => {
    const root = makeRoot(true)
    try {
      const result = await run(root)
      expect(result._tag).toBe("Failure")
      if (result._tag === "Failure") {
        expect(`${result.cause}`).toContain("the manifest does not agree")
      }
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
