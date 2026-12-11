import { useQuestion } from "../data"

export interface CypherProps {
  readonly query: string
  /** The line above the statement. */
  readonly caption?: string
}

function plural(n: number): string {
  return `${n} row${n === 1 ? "" : "s"}`
}

/* The question that drew the evidence, folded away: the statement as the
   store ran it, and how many rows came back. The words are the bake's;
   nothing here is retyped. */
export function Cypher({ query, caption = "The question, as put to the records" }: CypherProps) {
  const question = useQuestion(query)
  const tally = question.rows.length === 0 ? `${plural(0)} · an empty answer` : plural(question.rows.length)
  return (
    <details className="query more">
      <summary>{caption} <b>{tally}</b></summary>
      <pre>{question.statement}</pre>
    </details>
  )
}
