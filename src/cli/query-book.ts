/**
 * The query book's records, as both the runner and the check read
 * them: a named query is a typed record (QUERY-BOOK.md) — id, act,
 * question, statement, params, shape, rule, expectation, reason,
 * source — and the acts are one YAML document that asks them in
 * order. The runner (`kolofon query`, `kolofon outline`) and the
 * check's law 10 parse the same records through this module.
 */
import { parse as parseYaml } from "yaml"
import { parseQuestionFile } from "../domain/questions.ts"

/** The shapes the query book declares. */
export const SHAPES: ReadonlySet<string> = new Set([
  "value", "rows", "quote", "list", "pair", "tree", "chain", "bars", "dots", "path", "empty"
])

export const FIELD_RE = /^[ \t]*\/\/[ \t]*(id|act|shape|rule|expectation|reason|question|source):[ \t]*(.*?)[ \t]*$/

/** A named query as a typed record (QUERY-BOOK.md): id, act, question,
 *  statement, params, shape, rule, expectation, reason, source. */
export interface QueryRecord {
  readonly id: string
  readonly act: number
  readonly shape: string
  readonly question: string
  readonly rule?: string | undefined
  readonly expectation?: string | undefined
  readonly reason?: string | undefined
  readonly source?: string | undefined
  readonly params: Record<string, string>
  readonly statement: string
}

export const parseQueryRecord = (
  file: string,
  text: string
): { record?: QueryRecord; failures: Array<string> } => {
  const failures: Array<string> = []
  const fields: Record<string, string> = {}
  for (const line of text.split(/\r?\n/)) {
    const m = FIELD_RE.exec(line)
    if (m === null) continue
    if (fields[m[1]!] !== undefined) failures.push(`${file}: field ${m[1]} declared twice`)
    fields[m[1]!] = m[2]!
  }
  const id = fields["id"]
  const base = file.replace(/\.cypher$/, "")
  if (id === undefined) failures.push(`${file}: no id field`)
  else if (id !== base.split("-")[0]) {
    failures.push(`${file}: id ${id} does not match the file name's ${base.split("-")[0]}`)
  }
  const actRaw = fields["act"]
  const act = Number(actRaw)
  if (actRaw === undefined || !Number.isInteger(act) || act < 1 || act > 10) {
    failures.push(`${file}: act must be 1 to 10`)
  }
  const shape = fields["shape"] ?? ""
  if (!SHAPES.has(shape)) failures.push(`${file}: "${shape}" is not a shape of the book`)
  const question = fields["question"] ?? ""
  if (question.length === 0) failures.push(`${file}: no question field`)
  const source = fields["source"]
  const { params } = parseQuestionFile(text)
  // the statement, with every $param substituted as the string its
  // record declares: a year is a string the store compares byte for
  // byte, never a number
  let statement = text
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n")
    .trim()
  for (const [k, v] of Object.entries(params)) {
    const needle = `$${k}`
    if (!statement.includes(needle)) continue
    statement = statement.split(needle).join(JSON.stringify(v))
  }
  if (source === undefined || source === "store") {
    if (statement.length === 0) failures.push(`${file}: no statement`)
  } else if (source !== "resolution-report") {
    failures.push(`${file}: unknown source ${source}`)
  }
  if (failures.length > 0) return { failures }
  return {
    record: {
      id: id!,
      act,
      shape,
      question,
      rule: fields["rule"],
      expectation: fields["expectation"],
      reason: fields["reason"],
      source,
      params,
      statement
    },
    failures: []
  }
}

export interface ActEntry {
  readonly act: number
  readonly title: string
  readonly queries: ReadonlyArray<string>
}

export interface MovementEntry {
  readonly id: string
  readonly title: string
  readonly acts: ReadonlyArray<ActEntry>
}

/** analysis/acts.yaml: the ten acts in five movements, with the coda
 *  and the afterword, each act owning its named queries in order. */
export interface ActsDoc {
  readonly source: string
  readonly movements: ReadonlyArray<MovementEntry>
  readonly afterword?: { readonly title?: string; readonly queries?: ReadonlyArray<string> } | undefined
}

export const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v)

export const parseActsDoc = (text: string): { doc?: ActsDoc; failures: Array<string> } => {
  const failures: Array<string> = []
  let raw: unknown
  try {
    raw = parseYaml(text)
  } catch (e) {
    return { failures: [`acts.yaml does not parse: ${e}`] }
  }
  if (!isRecord(raw)) return { failures: ["acts.yaml is not a map"] }
  const source = typeof raw["source"] === "string" ? raw["source"] : ""
  const movementsRaw = raw["movements"]
  if (!Array.isArray(movementsRaw)) return { failures: ["acts.yaml holds no movements list"] }
  const movements: Array<MovementEntry> = []
  const actNumbers = new Set<number>()
  for (let i = 0; i < movementsRaw.length; i++) {
    const m = movementsRaw[i]
    const where = `movements[${i}]`
    if (!isRecord(m)) {
      failures.push(`${where}: a movement is not a map`)
      continue
    }
    const id = typeof m["id"] === "string" ? m["id"] : ""
    const title = typeof m["title"] === "string" ? m["title"] : ""
    const actsRaw = m["acts"]
    if (!Array.isArray(actsRaw)) {
      failures.push(`${where}: movement ${id} holds no acts list`)
      continue
    }
    const acts: Array<ActEntry> = []
    for (let j = 0; j < actsRaw.length; j++) {
      const a = actsRaw[j]
      const at = `${where}.acts[${j}]`
      if (!isRecord(a)) {
        failures.push(`${at}: an act is not a map`)
        continue
      }
      const act = Number(a["act"])
      if (!Number.isInteger(act) || act < 1 || act > 10) {
        failures.push(`${at}: act must be 1 to 10`)
        continue
      }
      if (actNumbers.has(act)) failures.push(`${at}: act ${act} appears twice`)
      actNumbers.add(act)
      const queriesRaw = a["queries"] ?? []
      if (!Array.isArray(queriesRaw)) {
        failures.push(`${at}: queries is not a list`)
        continue
      }
      const queries: Array<string> = []
      for (const q of queriesRaw) {
        if (typeof q === "string" && q.length > 0) queries.push(q)
        else failures.push(`${at}: a query name is not a string`)
      }
      acts.push({
        act,
        title: typeof a["title"] === "string" ? a["title"] : "",
        queries
      })
    }
    movements.push({ id, title, acts })
  }
  const afterwordRaw = raw["afterword"]
  let afterword: ActsDoc["afterword"] = undefined
  if (afterwordRaw !== undefined) {
    if (!isRecord(afterwordRaw)) {
      failures.push("afterword is not a map")
    } else {
      const queriesRaw = afterwordRaw["queries"] ?? []
      const queries = Array.isArray(queriesRaw)
        ? queriesRaw.filter((q): q is string => typeof q === "string" && q.length > 0)
        : []
      afterword = {
        title: typeof afterwordRaw["title"] === "string" ? afterwordRaw["title"] : "",
        queries
      }
    }
  }
  if (failures.length > 0) return { failures }
  return { doc: { source, movements, afterword }, failures: [] }
}
