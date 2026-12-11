import { useReader } from "./numbers"
import type { ChapterEntry, EvidenceEntry } from "./store"

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export interface WidgetProps {
  readonly entry: ChapterEntry
  readonly active: EvidenceEntry
  readonly onGraph: (evidence: EvidenceEntry) => void
}

function GraphIcon() {
  return (
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
      <path d="m6 15 5-7m3 0 5 7" />
      <circle cx="12" cy="5" r="3" />
      <circle cx="5" cy="17" r="3" />
      <circle cx="19" cy="17" r="3" />
    </svg>
  )
}

/* The panel: the chapter's tabs, and the evidence the step holds open.
   The tab strip is the same in every step; the one open is the step the
   reader is on. A click jumps to that step. An evidence that names its
   questions carries a graph view; the others carry none. */
export function Widget({ entry, active, onGraph }: WidgetProps) {
  const reader = useReader()
  const open = reader.openedIn(entry.number)
  return (
    <aside className="panel" aria-label={`Evidence of chapter ${pad(entry.number)}`}>
      <div className="panelBar">
        <i className="target" />
        <span>Evidence</span>
        {active.graph.length === 0 ? null : (
          <button className="graph-button" type="button" data-graph={active.graph.length} onClick={() => onGraph(active)}>
            <GraphIcon /> Graph view
          </button>
        )}
      </div>
      <div className="tabs" role="tablist" aria-label={`The evidence of ${entry.title}`}>
        {entry.evidence.map((evidence) => (
          <button
            key={evidence.number}
            type="button"
            role="tab"
            aria-selected={evidence.number === open}
            tabIndex={evidence.number === open ? 0 : -1}
            onClick={() => reader.open(evidence)}
          >
            <b>[{evidence.number}]</b> {evidence.label}
          </button>
        ))}
      </div>
      <div className="finding" role="tabpanel" aria-live="polite">
        {active.body}
      </div>
    </aside>
  )
}
