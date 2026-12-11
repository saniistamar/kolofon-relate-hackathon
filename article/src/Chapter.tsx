import { addressOf, type ChapterEntry } from "./store"
import { Prose } from "./Prose"
import { Widget } from "./Widget"

export interface ChapterProps {
  readonly entry: ChapterEntry
}

/* One chapter: one screen, the words on the left and the widget on the
   right. The chapter stands on its own: no act, no group. */
export function Chapter({ entry }: ChapterProps) {
  return (
    <section className="chapter" id={addressOf(entry)} data-chapter={entry.number}>
      <Prose entry={entry} />
      <Widget entry={entry} />
    </section>
  )
}
