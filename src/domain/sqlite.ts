/**
 * The table view: the data as tables, before the graph.
 *
 * The store is a graph of 241,104 nodes, and reading it means
 * traversing it. This is the other reading of the same data: the
 * normalized tables as they stand, and the interpretation layer's
 * mentions and readings as two more tables. Nothing here merges,
 * nothing is resolved, and nothing after the graph is here.
 *
 * A source table keeps its own columns and its own row order, and
 * every cell stays text: the file holds strings, and a number typed
 * over a shelfmark would be a lie about the source.
 *
 * The plan is the whole database before it is written: the tables, the
 * columns, the rows, in the order they are written. Two builds of the
 * same data give one plan, and one digest over it.
 */
import type { MentionView } from "./interpretation.ts"

export type Cell = string | number | null

export type ColumnType = "text" | "integer" | "real"

export interface SqliteColumn {
  readonly name: string
  readonly type: ColumnType
}

export interface SqliteTable {
  readonly name: string
  readonly columns: ReadonlyArray<SqliteColumn>
  readonly rows: ReadonlyArray<ReadonlyArray<Cell>>
}

export interface SqlitePlan {
  readonly tables: ReadonlyArray<SqliteTable>
}

/** One normalized table, as its file holds it. */
export interface SourceTable {
  readonly dataset: string
  readonly table: string
  readonly file: string
  readonly licence: string
  readonly sha256: string
  readonly columns: ReadonlyArray<string>
  readonly rows: ReadonlyArray<{ readonly [col: string]: string }>
}

/** One dataset, as the manifest holds it. */
export interface DatasetRow {
  readonly name: string
  readonly licence: string
}

/** The tables the view adds to the source tables. */
export const ADDED_TABLES: ReadonlyArray<string> = [
  "dataset",
  "table_manifest",
  "mention",
  "interpretation"
]

const textColumns = (names: ReadonlyArray<string>): ReadonlyArray<SqliteColumn> =>
  names.map((name) => ({ name, type: "text" as const }))

/** The source tables, in the manifest's order, each with its own
 *  columns and its own row order. */
const sourceTables = (
  tables: ReadonlyArray<SourceTable>
): ReadonlyArray<SqliteTable> =>
  tables.map((t) => ({
    name: t.table,
    columns: textColumns(t.columns),
    rows: t.rows.map((r) => t.columns.map((c) => r[c] ?? ""))
  }))

/** The datasets, and the tables each one holds. */
const datasetTables = (
  datasets: ReadonlyArray<DatasetRow>,
  tables: ReadonlyArray<SourceTable>
): ReadonlyArray<SqliteTable> => [
  {
    name: "dataset",
    columns: textColumns(["name", "licence"]),
    rows: datasets.map((d) => [d.name, d.licence])
  },
  {
    name: "table_manifest",
    columns: textColumns([
      "dataset",
      "table",
      "file",
      "rows",
      "sha256",
      "licence"
    ]),
    rows: tables.map((t) => [
      t.dataset,
      t.table,
      t.file,
      String(t.rows.length),
      t.sha256,
      t.licence
    ])
  }
]

/** The mentions, and the readings on them. A reading carries the
 *  place it read, so the table stands on its own: the source of the
 *  reading, its confidence, and the value when the source gave one. */
const interpretationTables = (
  mentions: ReadonlyArray<MentionView>
): ReadonlyArray<SqliteTable> => {
  const mentionRows: Array<ReadonlyArray<Cell>> = []
  const readingRows: Array<ReadonlyArray<Cell>> = []
  for (const m of mentions) {
    mentionRows.push([m.dataset, m.record, m.field, m.start, m.end, m.string])
    for (const i of m.interpretations) {
      readingRows.push([
        m.dataset,
        m.record,
        m.field,
        m.start,
        m.end,
        i.term,
        i.source,
        typeof i.confidence === "number" ? i.confidence : null,
        i.value ?? null
      ])
    }
  }
  return [
    {
      name: "mention",
      columns: [
        { name: "dataset", type: "text" },
        { name: "record", type: "text" },
        { name: "field", type: "text" },
        { name: "start", type: "integer" },
        { name: "end", type: "integer" },
        { name: "string", type: "text" }
      ],
      rows: mentionRows
    },
    {
      name: "interpretation",
      columns: [
        { name: "dataset", type: "text" },
        { name: "record", type: "text" },
        { name: "field", type: "text" },
        { name: "start", type: "integer" },
        { name: "end", type: "integer" },
        { name: "term", type: "text" },
        { name: "source", type: "text" },
        { name: "confidence", type: "real" },
        { name: "value", type: "text" }
      ],
      rows: readingRows
    }
  ]
}

/** The whole database, before it is written. */
export const buildPlan = (
  datasets: ReadonlyArray<DatasetRow>,
  tables: ReadonlyArray<SourceTable>,
  mentions: ReadonlyArray<MentionView>
): SqlitePlan => ({
  tables: [
    ...datasetTables(datasets, tables),
    ...sourceTables(tables),
    ...interpretationTables(mentions)
  ]
})

/** Two tables of one name would hide one another: the view refuses
 *  the plan that carries them. */
export const collisions = (plan: SqlitePlan): Array<string> => {
  const seen = new Set<string>()
  const found: Array<string> = []
  for (const t of plan.tables) {
    if (seen.has(t.name)) found.push(`${t.name}: two tables of one name`)
    seen.add(t.name)
  }
  return found
}

/** One cell, as the digest reads it: a string is quoted, so a cell
 *  that holds "1" and a cell that holds 1 do not read alike. */
export const cellText = (c: Cell): string =>
  c === null ? "null" : JSON.stringify(c)

/** The separator between the cells of a row: a control character no
 *  cell holds, so the cells of a row cannot run into each other. */
const SEP = "\u0001"

/** The plan as text: the table, its columns, and every row in order.
 *  The digest is taken over this, so two builds of the same data give
 *  one digest. */
export const planText = (plan: SqlitePlan): string => {
  const lines: Array<string> = []
  for (const t of plan.tables) {
    lines.push(`T ${t.name}`)
    lines.push(`C ${t.columns.map((c) => `${c.name}:${c.type}`).join(SEP)}`)
    for (const row of t.rows) {
      lines.push(`R ${row.map(cellText).join(SEP)}`)
    }
  }
  return lines.join("\n")
}
