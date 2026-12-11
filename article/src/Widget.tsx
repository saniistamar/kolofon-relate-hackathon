import { useReader } from "./numbers"
import type { ChapterEntry } from "./store"
import type { EvidenceEntry } from "./store"

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export interface WidgetProps {
  readonly entry: ChapterEntry
}

/* The panel: the chapter's tabs, and the one evidence open under them.
   The first tab is open until a <Ref> chooses another. */
export function Widget({ entry }: WidgetProps) {
  const reader = useReader()
  const open = reader.openedIn(entry.number)
  const active: EvidenceEntry | undefined =
    entry.evidence.find((evidence) => evidence.number === open) ?? entry.evidence[0]
  if (active === undefined) return null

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
            aria-selected={evidence.number === active.number}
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
