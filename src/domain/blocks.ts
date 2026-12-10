/**
 * The eight story blocks and their anchors: `analysis/blocks.yaml` in,
 * the outline check's markdown out. Pure — the file's meaning, the
 * verdict of an anchor against rows, and the rendered page. The engine
 * calls live in the command.
 *
 * An anchor is honest or it is nothing: hit is what the store answers,
 * never what the expectation hoped.
 */
import { parse as parseYaml } from "yaml"
import type { Json } from "./json.ts"
import { cmpStr } from "./json.ts"

export type Expectation =
  | { readonly kind: "rowsExist" }
  | { readonly kind: "count"; readonly value: number; readonly column?: string | undefined }
  | { readonly kind: "atLeast"; readonly value: number }
  | {
      readonly kind: "datasets"
      readonly values: ReadonlyArray<string>
      readonly column?: string | undefined
    }

export interface Anchor {
  readonly name: string
  /** The fact the block must show, as the first build wrote it. */
  readonly text: string
  readonly expect: Expectation
  readonly statement: string
  readonly note?: string | undefined
}

export interface StoryBlock {
  readonly id: string
  readonly title: string
  readonly note?: string | undefined
  readonly anchors: ReadonlyArray<Anchor>
}

export interface Measure {
  readonly name: string
  readonly statement: string
  readonly note?: string | undefined
}

export interface BlocksDoc {
  readonly source: string
  readonly blocks: ReadonlyArray<StoryBlock>
  readonly measures: ReadonlyArray<Measure>
}

// --- parsing -------------------------------------------------------------

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)

const strAt = (o: Record<string, unknown>, key: string): string | undefined => {
  const v = o[key]
  return typeof v === "string" && v.trim().length > 0 ? v : undefined
}

const numAt = (o: Record<string, unknown>, key: string): number | undefined => {
  const v = o[key]
  return typeof v === "number" && Number.isFinite(v) ? v : undefined
}

const strListAt = (o: Record<string, unknown>, key: string): Array<string> | undefined => {
  const v = o[key]
  if (!Array.isArray(v)) return undefined
  const out: Array<string> = []
  for (const item of v) if (typeof item === "string" && item.length > 0) out.push(item)
  return out
}

const parseExpectation = (
  raw: unknown,
  where: string,
  failures: Array<string>
): Expectation => {
  if (raw === undefined || raw === null) return { kind: "rowsExist" }
  if (!isRecord(raw)) {
    failures.push(`${where}: expect is not a map`)
    return { kind: "rowsExist" }
  }
  const kind = strAt(raw, "kind") ?? "rowsExist"
  switch (kind) {
    case "rowsExist":
      return { kind: "rowsExist" }
    case "count": {
      const value = numAt(raw, "value")
      if (value === undefined) {
        failures.push(`${where}: expect count without a number`)
        return { kind: "rowsExist" }
      }
      return { kind: "count", value, column: strAt(raw, "column") }
    }
    case "atLeast": {
      const value = numAt(raw, "value")
      if (value === undefined) {
        failures.push(`${where}: expect atLeast without a number`)
        return { kind: "rowsExist" }
      }
      return { kind: "atLeast", value }
    }
    case "datasets": {
      const values = strListAt(raw, "values")
      if (values === undefined || values.length === 0) {
        failures.push(`${where}: expect datasets without values`)
        return { kind: "rowsExist" }
      }
      return { kind: "datasets", values, column: strAt(raw, "column") }
    }
    default:
      failures.push(`${where}: unknown expect kind ${kind}`)
      return { kind: "rowsExist" }
  }
}

const parseAnchor = (
  raw: unknown,
  where: string,
  failures: Array<string>
): Anchor | undefined => {
  if (!isRecord(raw)) {
    failures.push(`${where}: an anchor is not a map`)
    return undefined
  }
  const name = strAt(raw, "name")
  const text = strAt(raw, "text")
  const statement = strAt(raw, "statement")
  if (name === undefined || statement === undefined) {
    failures.push(`${where}: an anchor without a name or a statement`)
    return undefined
  }
  return {
    name,
    text: text ?? name,
    expect: parseExpectation(raw["expect"], where, failures),
    statement,
    note: strAt(raw, "note")
  }
}

const blocksOf = (raw: unknown): { doc?: BlocksDoc; failures: Array<string> } => {
  const failures: Array<string> = []
  if (!isRecord(raw)) return { failures: ["blocks.yaml is not a map"] }
  const blocksRaw = raw["blocks"]
  if (!Array.isArray(blocksRaw)) return { failures: ["blocks.yaml holds no blocks list"] }
  const blocks: Array<StoryBlock> = []
  for (let i = 0; i < blocksRaw.length; i++) {
    const where = `blocks[${i}]`
    const b = blocksRaw[i]
    if (!isRecord(b)) {
      failures.push(`${where}: a block is not a map`)
      continue
    }
    const id = strAt(b, "id")
    const title = strAt(b, "title")
    if (id === undefined || title === undefined) {
      failures.push(`${where}: a block without an id or a title`)
      continue
    }
    const anchorsRaw = b["anchors"]
    if (!Array.isArray(anchorsRaw)) {
      failures.push(`${where}: block ${id} holds no anchors list`)
      continue
    }
    const anchors: Array<Anchor> = []
    for (let j = 0; j < anchorsRaw.length; j++) {
      const a = parseAnchor(anchorsRaw[j], `${where}.anchors[${j}]`, failures)
      if (a !== undefined) anchors.push(a)
    }
    blocks.push({ id, title, note: strAt(b, "note"), anchors })
  }
  const measuresRaw = raw["measures"]
  const measures: Array<Measure> = []
  if (measuresRaw !== undefined) {
    if (!Array.isArray(measuresRaw)) {
      failures.push("measures is not a list")
    } else {
      for (let i = 0; i < measuresRaw.length; i++) {
        const where = `measures[${i}]`
        const m = measuresRaw[i]
        if (!isRecord(m)) {
          failures.push(`${where}: a measure is not a map`)
          continue
        }
        const name = strAt(m, "name")
        const statement = strAt(m, "statement")
        if (name === undefined || statement === undefined) {
          failures.push(`${where}: a measure without a name or a statement`)
          continue
        }
        measures.push({ name, statement, note: strAt(m, "note") })
      }
    }
  }
  return { doc: { source: strAt(raw, "source") ?? "", blocks, measures }, failures }
}

export const parseBlocksDoc = (
  text: string
): { doc?: BlocksDoc; failures: Array<string> } => {
  let raw: unknown
  try {
    raw = parseYaml(text)
  } catch (e) {
    return { failures: [`blocks.yaml does not parse: ${e}`] }
  }
  return blocksOf(raw)
}

// --- evaluation ----------------------------------------------------------

export type Row = Readonly<Record<string, Json>>

export interface AnchorOutcome {
  readonly anchor: Anchor
  readonly verdict: "hit" | "miss" | "lint-refused" | "error"
  readonly found: string
  readonly evidence: ReadonlyArray<Row>
  readonly reason?: string | undefined
}

/** The verdict of one anchor: what the store answers against the expect. */
export const evaluateAnchor = (
  anchor: Anchor,
  columns: ReadonlyArray<string>,
  rows: ReadonlyArray<Row>
): AnchorOutcome => {
  const base = { anchor, evidence: rows.slice(0, 3) }
  switch (anchor.expect.kind) {
    case "rowsExist": {
      const hit = rows.length > 0
      return { ...base, verdict: hit ? "hit" : "miss", found: `${rows.length} rows` }
    }
    case "atLeast": {
      const hit = rows.length >= anchor.expect.value
      return {
        ...base,
        verdict: hit ? "hit" : "miss",
        found: `${rows.length} rows (need ${anchor.expect.value})`
      }
    }
    case "count": {
      const col = anchor.expect.column ?? columns[0]
      const first = rows[0]
      const raw = first === undefined || col === undefined ? undefined : first[col]
      const n = typeof raw === "number"
        ? raw
        : typeof raw === "string" && raw.trim() !== "" ? Number(raw) : NaN
      const found = Number.isNaN(n) ? JSON.stringify(raw ?? null) : String(n)
      return {
        ...base,
        verdict: n === anchor.expect.value ? "hit" : "miss",
        found: `${found} (expect ${anchor.expect.value})`
      }
    }
    case "datasets": {
      const col = anchor.expect.column ?? "dataset"
      const got = new Set<string>()
      for (const r of rows) {
        const v = r[col]
        if (typeof v === "string") got.add(v)
      }
      const missing = anchor.expect.values.filter((d) => !got.has(d))
      return {
        ...base,
        verdict: missing.length === 0 ? "hit" : "miss",
        found: missing.length === 0
          ? `${anchor.expect.values.join(", ")} all present`
          : `missing: ${missing.join(", ")}`
      }
    }
  }
}

// --- rendering -----------------------------------------------------------

export interface OutlineTotals {
  readonly blocks: number
  readonly anchors: number
  readonly hit: number
  readonly miss: number
  readonly lintRefused: number
  readonly error: number
}

export interface MeasureOutcome {
  readonly measure: Measure
  readonly rows: ReadonlyArray<Row>
  readonly refused?: string | undefined
  readonly error?: string | undefined
}

const jsonLine = (row: Row): string => {
  const keys = Object.keys(row).sort(cmpStr)
  const parts: Array<string> = []
  for (const k of keys) {
    const v = row[k]
    const text = typeof v === "string"
      ? (v.length > 120 ? v.slice(0, 117) + "..." : v)
      : JSON.stringify(v)
    parts.push(`${k}: ${text}`)
  }
  return parts.join(" | ")
}

const totalsOf = (outcomes: ReadonlyArray<{ readonly block: StoryBlock; readonly anchors: ReadonlyArray<AnchorOutcome> }>): OutlineTotals => {
  let anchors = 0
  let hit = 0
  let miss = 0
  let lintRefused = 0
  let error = 0
  for (const b of outcomes) {
    for (const a of b.anchors) {
      anchors += 1
      if (a.verdict === "hit") hit += 1
      else if (a.verdict === "miss") miss += 1
      else if (a.verdict === "lint-refused") lintRefused += 1
      else error += 1
    }
  }
  return {
    blocks: outcomes.length,
    anchors,
    hit,
    miss,
    lintRefused,
    error
  }
}

/** The counts the outline check's summary carries, and the gate reads. */
export const outlineTotals = totalsOf

export const renderOutline = (
  doc: BlocksDoc,
  digest: { readonly hash: string; readonly rows: number },
  blockOutcomes: ReadonlyArray<{ readonly block: StoryBlock; readonly anchors: ReadonlyArray<AnchorOutcome> }>,
  measureOutcomes: ReadonlyArray<MeasureOutcome>
): string => {
  const lines: Array<string> = []
  const push = (s: string): void => {
    lines.push(s)
  }
  push("# Outline check — the eight story blocks against the store")
  push("")
  push("Generated by `kolofon blocks` from `analysis/blocks.yaml`.")
  if (doc.source.length > 0) push(`Source: ${doc.source}`)
  push("")
  push(`Store: digest \`${digest.hash}\` over ${digest.rows} rows. Read-only: the check wrote nothing into the store.`)
  push("")
  const totals = totalsOf(blockOutcomes)
  push(
    `Anchors: ${totals.anchors} over ${totals.blocks} blocks — ` +
      `${totals.hit} hit, ${totals.miss} miss, ` +
      `${totals.lintRefused} refused by the lint, ${totals.error} error.`
  )
  push("")
  for (const b of blockOutcomes) {
    push(`## ${b.block.id} — ${b.block.title}`)
    push("")
    if (b.block.note !== undefined) {
      push(`> ${b.block.note}`)
      push("")
    }
    push("| anchor | the fact as expected | what the store answers | verdict |")
    push("| --- | --- | --- | --- |")
    for (const a of b.anchors) {
      const expected = a.anchor.text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ")
      const found = a.found.replace(/\|/g, "\\|")
      push(`| ${a.anchor.name} | ${expected} | ${found} | ${a.verdict} |`)
    }
    push("")
    const evidenced = b.anchors.filter((a) => a.evidence.length > 0)
    if (evidenced.length > 0) {
      push("Evidence, the first rows as the store gives them:")
      push("")
      for (const a of evidenced) {
        push(`- ${a.anchor.name}:`)
        for (const row of a.evidence) push(`  - ${jsonLine(row)}`)
      }
      push("")
    }
    const reasoned = b.anchors.filter((a) => a.reason !== undefined)
    if (reasoned.length > 0) {
      for (const a of reasoned) push(`- ${a.anchor.name}: ${a.reason}`)
      push("")
    }
    if (b.block.note === undefined && b.anchors.every((a) => a.anchor.note === undefined)) continue
    for (const a of b.anchors) {
      if (a.anchor.note !== undefined) push(`Note, ${a.anchor.name}: ${a.anchor.note}`)
    }
    if (b.anchors.some((a) => a.anchor.note !== undefined)) push("")
  }
  if (measureOutcomes.length > 0) {
    push("## Gaps this siege does not close")
    push("")
    for (const m of measureOutcomes) {
      push(`### ${m.measure.name}`)
      push("")
      if (m.refused !== undefined) {
        push(`The lint refused the measure's statement: ${m.refused}`)
      } else if (m.error !== undefined) {
        push(`The measure failed: ${m.error}`)
      } else {
        push("Measured now:")
        push("")
        for (const row of m.rows) push(`- ${jsonLine(row)}`)
      }
      if (m.measure.note !== undefined) {
        push("")
        push(`> ${m.measure.note}`)
      }
      push("")
    }
  }
  push("## Summary")
  push("")
  push(`blocks: ${totals.blocks}`)
  push(`anchors: ${totals.anchors}`)
  push(`hit: ${totals.hit}`)
  push(`miss: ${totals.miss}`)
  push(`lint-refused: ${totals.lintRefused}`)
  push(`error: ${totals.error}`)
  push("")
  return lines.join("\n")
}
