import { describe, expect, it } from "vitest"
import { readFileSync } from "node:fs"
import { createHash } from "node:crypto"
import { fileURLToPath } from "node:url"
import { parseCsv, parseCsvRows, rowsOf } from "./csv.ts"

const root = new URL("../../", import.meta.url)
const read = (name: string) =>
  readFileSync(fileURLToPath(new URL(name, root)), "utf8")
const readBytes = (name: string) =>
  readFileSync(fileURLToPath(new URL(name, root)))

describe("the csv reader", () => {
  it("holds the manifest's row count for every table", () => {
    const manifest = JSON.parse(read("data/normalized/MANIFEST.json")) as {
      tables: Array<{ file: string; rows: number; sha256: string }>
    }
    expect(manifest.tables.length).toBe(12) // ten at the handoff, the two fetched tables of the stretch beside them
    for (const t of manifest.tables) {
      const rows = parseCsvRows(read(`data/normalized/${t.file}`))
      expect(rows.length).toBe(t.rows)
      const digest = createHash("sha256")
        .update(readBytes(`data/normalized/${t.file}`))
        .digest("hex")
      expect(digest).toBe(t.sha256)
    }
  })

  it("reads quoted fields with commas, quotes and newlines", () => {
    const text = 'a,b,c\n"one, two","say ""hi""","line1\nline2"\n'
    const rows = parseCsvRows(text)
    expect(rows.length).toBe(1)
    expect(rows[0]!["a"]).toBe("one, two")
    expect(rows[0]!["b"]).toBe('say "hi"')
    expect(rows[0]!["c"]).toBe("line1\nline2")
  })

  it("reads CRLF records and a BOM", () => {
    const rows = parseCsvRows("\uFEFFx,y\r\n1,2\r\n3,4\r\n")
    expect(rows.length).toBe(2)
    expect(rows[0]!["x"]).toBe("1")
    expect(rows[1]!["y"]).toBe("4")
  })

  it("keeps an empty trailing field", () => {
    const records = parseCsv("a,b,c\n1,\n")
    expect(records).toEqual([["a", "b", "c"], ["1", ""]])
    const rows = rowsOf(records)
    expect(rows.length).toBe(1)
    expect(rows[0]!["b"]).toBe("")
    expect(rows[0]!["c"]).toBe("")
  })
})
