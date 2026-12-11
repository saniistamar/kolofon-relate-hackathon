/**
 * The writer: the plan goes to a SQLite file, and what comes back is
 * what the plan said. The file is written in a temp directory; the
 * real one is a build product.
 */
import { describe, expect, it } from "vitest"
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import { buildPlan, type SourceTable } from "../domain/sqlite.ts"
import { digestOfPlan, writeSqlite } from "./sqlite.ts"

const source = (over: Partial<SourceTable> = {}): SourceTable => ({
  dataset: "british-library",
  table: "bl_record",
  file: "bl_record.csv",
  licence: "CC0 1.0",
  sha256: "a".repeat(64),
  columns: ["reference", "title"],
  rows: [
    { reference: "Add MS 12277", title: "Sastra" },
    { reference: "Add MS 12278", title: "" }
  ],
  ...over
})

const plan = buildPlan(
  [{ name: "british-library", licence: "CC0 1.0" }],
  [source()],
  []
)

describe("the table view", () => {
  it("writes the tables and the rows the plan holds", () => {
    const dir = mkdtempSync(join(tmpdir(), "kolofon-sqlite-"))
    const path = join(dir, "kolofon.sqlite")
    try {
      const written = writeSqlite(path, plan)
      expect(written.path).toBe(path)
      const db = new DatabaseSync(path, { readOnly: true })
      try {
        const names = db
          .prepare("select name from sqlite_master where type = 'table' order by name")
          .all()
          .map((r) => String(r["name"]))
        expect(names).toEqual([
          "bl_record",
          "dataset",
          "interpretation",
          "mention",
          "table_manifest"
        ])
        const rows = db.prepare('select * from "bl_record" order by "reference"').all()
        expect(rows.length).toBe(2)
        expect(String(rows[0]!["reference"])).toBe("Add MS 12277")
        expect(String(rows[0]!["title"])).toBe("Sastra")
        expect(String(rows[1]!["title"])).toBe("")
      } finally {
        db.close()
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("holds the row count of every table", () => {
    const dir = mkdtempSync(join(tmpdir(), "kolofon-sqlite-"))
    const path = join(dir, "kolofon.sqlite")
    try {
      const written = writeSqlite(path, plan)
      const db = new DatabaseSync(path, { readOnly: true })
      try {
        for (const t of written.tables) {
          const n = db.prepare(`select count(*) as n from "${t.name}"`).get()
          expect(Number(n!["n"])).toBe(t.rows)
        }
      } finally {
        db.close()
      }
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("gives two writes of the same plan one digest", () => {
    const dir = mkdtempSync(join(tmpdir(), "kolofon-sqlite-"))
    try {
      const first = writeSqlite(join(dir, "a.sqlite"), plan)
      const second = writeSqlite(join(dir, "b.sqlite"), plan)
      expect(first.digest).toBe(second.digest)
      expect(first.digest).toBe(digestOfPlan(plan))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
