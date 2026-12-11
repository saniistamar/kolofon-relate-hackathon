import { useEffect, useMemo, useRef, useState } from "react"
import { useQuestion } from "./data"
import { count, datasetKey } from "./display"
import { shortName } from "./graph"
import type { EvidenceEntry } from "./store"
import type { Question, Row } from "./types"

/* The graph view: the questions an evidence names, and the rows each one
   returned, drawn as the design sheet draws them. The question stands at
   the left and one branch reaches each row's identity; choosing a branch
   turns its line vermilion. The Cypher statement sits under the fan, open,
   because the statement is part of the evidence. The drawing is a fan of
   rows, not a map of the store: the Explorer keeps that. */

interface Branch {
  /** The row's identity, as printed on the branch. */
  readonly label: string
  /** The row's other fields, one line each. */
  readonly values: readonly string[]
}

/* Text offsets are the query's mechanism, not its answer. */
const OFFSETS = new Set(["at", "start", "end", "offset"])

function cell(value: Row[string] | undefined): string {
  if (value === null || value === undefined) return ""
  if (Array.isArray(value)) {
    const parts = value.filter((part) => part !== null).map((part) => String(part))
    if (parts.length === 0) return ""
    /* A list of archive records is a count, not a sentence. */
    if (parts.every((part) => datasetKey(part) !== "")) {
      return `${count(parts.length)} ${parts.length === 1 ? "record" : "records"}`
    }
    return parts.length <= 3 ? parts.map(shortName).join(" · ") : `${count(parts.length)} values`
  }
  if (typeof value === "number") return count(value)
  return shortName(String(value))
}

/* A count that another field already carries is not printed twice: the
   query's own tally sits in the branch's "3 records". */
function settle(values: readonly string[]): readonly string[] {
  return values.filter((value) => {
    if (!/^\d[\d,]*$/.test(value)) return true
    return !values.some((other) => other !== value && other.includes(value))
  })
}

function branchesOf(question: Question): readonly Branch[] {
  const [identity, ...rest] = question.columns
  if (identity === undefined) return []
  const fields = rest.filter((column) => !OFFSETS.has(column))
  const order: Array<string> = []
  const values = new Map<string, Array<string>>()
  for (const row of question.rows) {
    const label = cell(row[identity])
    if (label === "") continue
    let held = values.get(label)
    if (held === undefined) {
      held = []
      values.set(label, held)
      order.push(label)
    }
    for (const field of fields) {
      const value = cell(row[field])
      if (value.length > 0 && !held.includes(value)) held.push(value)
    }
  }
  return order.map((label) => ({ label, values: settle(values.get(label) ?? []) }))
}

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

function Fan({ question }: { readonly question: Question }) {
  const branches = useMemo(() => branchesOf(question), [question])
  const [chosen, setChosen] = useState(0)
  if (branches.length === 0) {
    return <p className="query-empty">{question.empty ?? "No rows came back."}</p>
  }
  const height = branches.length * 52
  return (
    <div className="branches" style={{ height }}>
      <span>the query</span>
      <svg viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
        {branches.map((branch, index) => (
          <path
            key={branch.label}
            pathLength={1}
            style={{ animationDelay: `${index * 60}ms` }}
            d={`M0 ${height / 2} C52 ${height / 2} 48 ${26 + index * 52} 100 ${26 + index * 52}`}
            stroke={index === chosen ? "var(--red)" : "#a79680"}
            strokeWidth={index === chosen ? 2 : 1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      <div>
        {branches.map((branch, index) => (
          <button
            key={branch.label}
            type="button"
            aria-pressed={index === chosen}
            title={branch.values.join(" · ")}
            onClick={() => setChosen(index)}
          >
            {branch.label}
            {branch.values.length > 0 && <small>{branch.values.join(" · ")}</small>}
          </button>
        ))}
      </div>
    </div>
  )
}

function QueryView({ id }: { readonly id: string }) {
  const question = useQuestion(id)
  return (
    <section className="query-view" data-query={id} data-rows={question.rows.length}>
      <h3>{question.question}</h3>
      <Fan question={question} />
      <details open>
        <summary>Cypher statement</summary>
        <pre><code>{question.statement}</code></pre>
      </details>
    </section>
  )
}

export interface GraphViewProps {
  readonly evidence: EvidenceEntry
  readonly chapter: string
  readonly onClose: () => void
}

export function GraphView({ evidence, chapter, onClose }: GraphViewProps) {
  const dialog = useRef<HTMLDialogElement | null>(null)

  useEffect(() => {
    const element = dialog.current
    if (element === null) return
    const overflow = document.body.style.overflow
    document.body.style.overflow = "hidden"
    if (!element.open) element.showModal()
    return () => {
      document.body.style.overflow = overflow
    }
  }, [])

  /* Closing through the dialog lets the browser return focus to the button
     that opened it before this component goes. */
  const close = (): void => {
    dialog.current?.close()
  }

  return (
    <dialog
      ref={dialog}
      className="graphsheet"
      aria-labelledby="graph-title"
      onClose={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) close()
      }}
    >
      <div className="sheetHead">
        <h2 id="graph-title">Evidence {pad(evidence.number)}</h2>
        <button className="close" onClick={close} aria-label="Close">
          <svg viewBox="0 0 30 30" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M5 5L25 25M25 5L5 25" />
          </svg>
        </button>
      </div>
      <div className="graphsheet-body">
        <p className="graphsheet-where">{chapter} · {evidence.label}</p>
        {evidence.graph.map((id) => (
          <QueryView key={id} id={id} />
        ))}
      </div>
    </dialog>
  )
}
