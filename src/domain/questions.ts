/**
 * A question file: the header that states the question and its
 * parameters, and the statement under it. Pure: text in, meaning out.
 *
 *   // Q01 - which records cite each other
 *   // question: Which records cite each other?
 *   // param: limit=50
 *   MATCH (a:Manuscript)-[r:CITES]->(b:Manuscript) ...
 *
 * The lint verdict is pure too: the engine's own notifications in, the
 * refusal out. A statement the engine does not recognise never runs.
 */
import type { Json } from "./json.ts"

const PARAM_RE = /^[ \t]*\/\/[ \t]*param:[ \t]*(\w+)[ \t]*=[ \t]*(.*?)[ \t]*$/
const QUESTION_RE = /^[ \t]*\/\/[ \t]*question:[ \t]*(.*)$/

export interface QuestionFile {
  readonly question: string
  readonly params: Record<string, string>
  /** The statement with every `$param` substituted by its literal. */
  readonly statement: string
}

export const parseQuestionFile = (text: string): QuestionFile => {
  const params: Record<string, string> = {}
  let question = ""
  for (const line of text.split(/\r?\n/)) {
    const m = PARAM_RE.exec(line)
    if (m !== null) params[m[1]!] = m[2]!
    const q = QUESTION_RE.exec(line)
    if (q !== null && question === "") question = q[1]!.trim()
  }
  let statement = text
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n")
    .trim()
  for (const [k, v] of Object.entries(params)) {
    const needle = `$${k}`
    if (!statement.includes(needle)) continue
    const rep = /^-?\d+(\.\d+)?$/.test(v) ? v : JSON.stringify(v)
    statement = statement.split(needle).join(rep)
  }
  return { question, params, statement }
}

/** One thing the engine does not recognise, in the engine's own words. */
export interface LintFinding {
  readonly code: string
  readonly title: string
  readonly description: string
}

const textAt = (v: Json): string => (typeof v === "string" ? v : "")

/**
 * The lint: a notification whose category is UNRECOGNIZED means a
 * label, a relationship type or a property key the store does not
 * hold. Such a statement must not run; this is the check that would
 * have caught the twenty-two questions that answered nothing.
 */
export const unrecognizedFindings = (
  notifications: ReadonlyArray<Json>
): Array<LintFinding> => {
  const out: Array<LintFinding> = []
  for (const n of notifications) {
    if (n === null || typeof n !== "object" || Array.isArray(n)) continue
    const o = n as Record<string, Json>
    if (o["category"] !== "UNRECOGNIZED") continue
    out.push({
      code: textAt(o["code"] ?? null),
      title: textAt(o["title"] ?? null),
      description: textAt(o["description"] ?? null)
    })
  }
  return out
}

/** The honest reason a question with no rows carries. */
export const EMPTY_REASON =
  "no row in the store matches this statement as written"
