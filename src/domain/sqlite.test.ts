/**
 * The table plan: the shape of the view, the order of its rows, and
 * the digest over it. The plan is pure, so it is tested here: two
 * builds of the same data give one plan and one digest.
 */
import { describe, expect, it } from "vitest"
import {
  ADDED_TABLES,
  buildPlan,
  cellText,
  collisions,
  planText,
  type SourceTable
} from "./sqlite.ts"
import type { MentionView } from "./interpretation.ts"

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

const mention = (over: Partial<MentionView> = {}): MentionView => ({
  dataset: "british-library",
  record: "british-library:Add MS 12277",
  field: "custodial_history",
  start: 10,
  end: 23,
  string: "John Crawfurd",
  interpretations: [
    { term: "from_party", source: "read:custody:Add MS 12277#1:abc", confidence: 0.97, value: undefined }
  ],
  ...over
})

describe("the table plan", () => {
  it("holds the source tables with their own columns and their own rows", () => {
    const plan = buildPlan(
      [{ name: "british-library", licence: "CC0 1.0" }],
      [source()],
      []
    )
    const t = plan.tables.find((x) => x.name === "bl_record")
    expect(t).toBeDefined()
    expect(t!.columns.map((c) => c.name)).toEqual(["reference", "title"])
    expect(t!.columns.every((c) => c.type === "text")).toBe(true)
    expect(t!.rows).toEqual([
      ["Add MS 12277", "Sastra"],
      ["Add MS 12278", ""]
    ])
  })

  it("holds the datasets and the manifest of the tables", () => {
    const plan = buildPlan(
      [{ name: "british-library", licence: "CC0 1.0" }],
      [source()],
      []
    )
    const d = plan.tables.find((x) => x.name === "dataset")
    expect(d!.rows).toEqual([["british-library", "CC0 1.0"]])
    const m = plan.tables.find((x) => x.name === "table_manifest")
    expect(m!.rows).toEqual([
      ["british-library", "bl_record", "bl_record.csv", "2", "a".repeat(64), "CC0 1.0"]
    ])
  })

  it("holds the mentions and the readings on them", () => {
    const plan = buildPlan(
      [{ name: "british-library", licence: "CC0 1.0" }],
      [source()],
      [mention()]
    )
    const mn = plan.tables.find((x) => x.name === "mention")
    expect(mn!.rows).toEqual([
      ["british-library", "british-library:Add MS 12277", "custodial_history", 10, 23, "John Crawfurd"]
    ])
    const it_ = plan.tables.find((x) => x.name === "interpretation")
    expect(it_!.rows).toEqual([
      [
        "british-library",
        "british-library:Add MS 12277",
        "custodial_history",
        10,
        23,
        "from_party",
        "read:custody:Add MS 12277#1:abc",
        0.97,
        null
      ]
    ])
  })

  it("keeps the order of the source rows and the order of the mentions", () => {
    const tables = [
      source(),
      source({ table: "bl_field", file: "bl_field.csv", rows: [
        { reference: "b", title: "t" },
        { reference: "a", title: "u" }
      ] })
    ]
    const mentions = [
      mention({ record: "british-library:Add MS 12278", start: 5 }),
      mention({ record: "british-library:Add MS 12277", start: 10 })
    ]
    const plan = buildPlan([], tables, mentions)
    expect(plan.tables.find((x) => x.name === "bl_field")!.rows[0]).toEqual(["b", "t"])
    // the mentions keep the order the layer gave them
    expect(plan.tables.find((x) => x.name === "mention")!.rows.map((r) => r[3])).toEqual([5, 10])
  })

  it("gives two builds of the same data one plan and one digest", () => {
    const one = buildPlan(
      [{ name: "british-library", licence: "CC0 1.0" }],
      [source()],
      [mention()]
    )
    const two = buildPlan(
      [{ name: "british-library", licence: "CC0 1.0" }],
      [source()],
      [mention()]
    )
    expect(planText(one)).toBe(planText(two))
  })

  it("tells one data from another", () => {
    const one = buildPlan([], [source()], [mention()])
    const two = buildPlan([], [source({ sha256: "b".repeat(64) })], [mention()])
    expect(planText(one)).not.toBe(planText(two))
    const three = buildPlan([], [source()], [mention({ string: "John Crawfurd " })])
    expect(planText(one)).not.toBe(planText(three))
  })

  it("reads a text cell and a number cell apart", () => {
    expect(cellText("1")).not.toBe(cellText(1))
    expect(cellText(null)).toBe("null")
  })

  it("refuses two tables of one name", () => {
    const plan = buildPlan([], [source(), source({ file: "other.csv" })], [])
    expect(collisions(plan)).toEqual(["bl_record: two tables of one name"])
  })

  it("names the tables it adds", () => {
    expect(ADDED_TABLES).toEqual(["dataset", "table_manifest", "mention", "interpretation"])
  })
})
