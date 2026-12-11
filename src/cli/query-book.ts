/**
 * The query book's records, as both the runner and the check read them:
 * a named query is a typed record (QUERY-BOOK.md) — id, act, question,
 * statement, params, shape, rule, expectation, reason, source.
 */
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
