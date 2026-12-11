import { useLayoutEffect, useMemo, useRef, type CSSProperties, type RefObject } from "react"
import { Beat } from "./Beat"
import { ChapterTitle } from "./ChapterTitle"
import { createStage, type Jump } from "./stage"
import { addressOf, type ChapterEntry, type EvidenceEntry } from "./store"

function keyOf(evidence: EvidenceEntry): string {
  return evidence.id ?? String(evidence.number)
}

export interface StoryProps {
  readonly entries: readonly ChapterEntry[]
  readonly still: boolean
  readonly current: number
  readonly onStep: (index: number) => void
  readonly moveChapter: RefObject<Jump | null>
  readonly onChapter: (entry: ChapterEntry) => void
  readonly onSources: () => void
  readonly onGraph: (evidence: EvidenceEntry) => void
}

/* The story: one stage, a step for every evidence. The chapter's primer
   stands once for all its steps and only its underline moves; only the
   panel changes as the reader scrolls. Under reduced motion the stage
   unpins and every step is laid out in order, the primer printed once at
   the chapter's first step. */
export function Story({ entries, still, current, onStep, moveChapter, onChapter, onSources, onGraph }: StoryProps) {
  const article = useRef<HTMLElement | null>(null)
  const items = useMemo(
    () => entries.flatMap((entry) => entry.evidence.map((evidence) => ({ entry, evidence }))),
    [entries],
  )
  const shown = current > 0 ? entries[current - 1] : entries[0]

  useLayoutEffect(() => {
    const node = article.current
    if (node === null || still) return
    const stage = createStage(node, onStep)
    moveChapter.current = stage.jump
    return () => {
      stage.dispose()
      moveChapter.current = null
    }
  }, [still, onStep, moveChapter])

  const next = (index: number): void => {
    const item = items[index]
    if (item === undefined) return
    if (item.entry.number === entries.length) {
      onSources()
      return
    }
    onChapter(entries[item.entry.number] ?? item.entry)
  }

  return (
    <article ref={article} className="story" style={{ "--steps": items.length } as CSSProperties}>
      {!still && items.map((item, index) => (
        <div
          key={item.evidence.number}
          className="marker"
          id={`e=${keyOf(item.evidence)}`}
          style={{ top: `calc(${index} * var(--step))` }}
        >
          {index === 0 || items[index - 1]?.entry.number !== item.entry.number
            ? <div id={addressOf(item.entry)} />
            : null}
        </div>
      ))}
      <div className="reader">
        {!still && (
          <div className="headings">
            {entries.map((entry, index) => (
              <ChapterTitle key={entry.number} entry={entry} hidden={index !== 0} />
            ))}
          </div>
        )}
        {!still && shown !== undefined && <div className="copy">{shown.prose}</div>}
        {items.map((item, index) => (
          <Beat
            key={item.evidence.number}
            entry={item.entry}
            evidence={item.evidence}
            still={still}
            first={item.entry.evidence[0] === item.evidence}
            onGraph={onGraph}
            next={() => next(index)}
            nextLabel={item.entry.number === entries.length ? "Sources & notes" : "Next chapter"}
          />
        ))}
      </div>
    </article>
  )
}
