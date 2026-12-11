import { useReader } from "./numbers"
import { addressOf, type ChapterEntry, type EvidenceEntry } from "./store"
import { Widget } from "./Widget"

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export interface BeatProps {
  readonly entry: ChapterEntry
  readonly evidence: EvidenceEntry
  readonly still: boolean
  readonly first: boolean
  readonly next: () => void
  readonly nextLabel: string
  readonly onGraph: (evidence: EvidenceEntry) => void
}

/* One step of a chapter: the chapter's words stand on the left, this
   evidence shows on the right, and the controls carry the reader on.
   Under reduced motion every step is laid out in one column and the
   first prints the chapter's name. */
export function Beat({ entry, evidence, still, first, next, nextLabel, onGraph }: BeatProps) {
  const reader = useReader()
  const group = entry.evidence
  const index = group.indexOf(evidence)
  const last = index === group.length - 1
  const following = group[index + 1]
  const key = evidence.id ?? String(evidence.number)
  return (
    <section
      className="beat"
      data-evidence={evidence.number}
      data-chapter={entry.number}
      id={still ? `e=${key}` : undefined}
    >
      {still && first && (
        <div className="copy">
          <p className="kicker">{pad(entry.number)} — {entry.kicker}</p>
          <h2 id={addressOf(entry)}>{entry.title}</h2>
          <div className="words">{entry.prose}</div>
        </div>
      )}
      <Widget entry={entry} active={evidence} onGraph={onGraph} />
      {(!still || last) && (
        <div className="step-controls">
          <div className="part">
            <span>{pad(index + 1)} / {pad(group.length)}</span>
            <i />
            <b>
              {following !== undefined && (
                <button type="button" onClick={() => reader.open(following)}>Next evidence</button>
              )}
            </b>
          </div>
          <button type="button" className="next" onClick={next}>
            {nextLabel} <span aria-hidden="true">→</span>
          </button>
        </div>
      )}
    </section>
  )
}
