import { useReader } from "./numbers"
import type { ChapterEntry, EvidenceEntry } from "./store"

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export interface WidgetProps {
  readonly entry: ChapterEntry
  readonly active: EvidenceEntry
}

/* The panel: the chapter's tabs, and the evidence the step holds open.
   The tab strip is the same in every step; the one open is the step the
   reader is on. A click jumps to that step. */
export function Widget({ entry, active }: WidgetProps) {
  const reader = useReader()
  const open = reader.openedIn(entry.number)
  return (
    <aside className="panel" aria-label={`Evidence of chapter ${pad(entry.number)}`}>
      <div className="panelBar">
        <i className="target" />
        <span>Evidence</span>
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
