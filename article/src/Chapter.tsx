import { useRef } from "react"
import { useReader } from "./numbers"
import { addressOf, type ChapterEntry } from "./store"
import { Prose } from "./Prose"
import { Thread } from "./Thread"
import { Widget } from "./Widget"

export interface ChapterProps {
  readonly entry: ChapterEntry
}

/* One chapter: one screen, the words on the left and the widget on the
   right. The chapter stands on its own: no act, no group. */
export function Chapter({ entry }: ChapterProps) {
  const section = useRef<HTMLElement | null>(null)
  const reader = useReader()
  return (
    <section className="chapter" id={addressOf(entry)} data-chapter={entry.number} ref={section}>
      <Prose entry={entry} />
      <Widget entry={entry} />
      <Thread section={section} open={reader.openedIn(entry.number)} />
    </section>
  )
}
