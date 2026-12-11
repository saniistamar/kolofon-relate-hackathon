/**
 * The writer: the plan goes to a SQLite file.
 *
 * `node:sqlite` is in Node itself, so the view needs no dependency.
 * The file is written in one transaction and closed; the digest is
 * taken over the plan's text, not over the file's bytes, because the
 * bytes of a SQLite file are the engine's business and the digest is
 * ours.
 */
import { createHash } from "node:crypto"
import { mkdirSync, rmSync } from "node:fs"
import { dirname } from "node:path"
import { DatabaseSync } from "node:sqlite"
import { planText, type Cell, type SqlitePlan } from "../domain/sqlite.ts"

export interface SqliteTableCount {
  readonly name: string
  readonly rows: number
}

export interface SqliteWrite {
  readonly path: string
  readonly digest: string
  readonly tables: ReadonlyArray<SqliteTableCount>
}

/** An identifier, quoted: a column name may hold anything. */
const quote = (name: string): string => `"${name.replace(/"/g, '""')}"`

const sqlType = (type: string): string =>
  type === "integer" ? "INTEGER" : type === "real" ? "REAL" : "TEXT"

/** The digest of the plan: two builds of the same data give one. */
export const digestOfPlan = (plan: SqlitePlan): string =>
  createHash("sha256").update(planText(plan), "utf8").digest("hex")

/** Write the plan. The file is built from nothing, so two builds
 *  give the same file; the digest says so about the content. */
export const writeSqlite = (path: string, plan: SqlitePlan): SqliteWrite => {
  mkdirSync(dirname(path), { recursive: true })
  rmSync(path, { force: true })
  const db = new DatabaseSync(path)
  try {
    db.exec("BEGIN")
    for (const t of plan.tables) {
      const columns = t.columns.map((c) => `${quote(c.name)} ${sqlType(c.type)}`).join(", ")
      db.exec(`CREATE TABLE ${quote(t.name)} (${columns})`)
      if (t.rows.length === 0) continue
      const placeholders = t.columns.map(() => "?").join(", ")
      const insert = db.prepare(
        `INSERT INTO ${quote(t.name)} VALUES (${placeholders})`
      )
      for (const row of t.rows) {
        insert.run(...(row as ReadonlyArray<Cell>))
      }
    }
    db.exec("COMMIT")
    // the places a reader asks for: the dataset, the record, the field
    for (const name of ["mention", "interpretation"]) {
      const t = plan.tables.find((x) => x.name === name)
      if (t === undefined) continue
      const cols = ["dataset", "record", "field"]
        .filter((c) => t.columns.some((x) => x.name === c))
        .map((c) => quote(c))
        .join(", ")
      db.exec(`CREATE INDEX ${quote(`idx_${name}`)} ON ${quote(t.name)} (${cols})`)
    }
  } finally {
    db.close()
  }
  return {
    path,
    digest: digestOfPlan(plan),
    tables: plan.tables.map((t) => ({ name: t.name, rows: t.rows.length }))
  }
}
