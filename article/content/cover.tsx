import type { ReactNode } from "react"

/* The cover's words. The plate behind them is drawn from the record's own
   numbers, so no number lives here.

   The title is marked for the scroll: the two names part, and the
   conjunction drifts out letter by letter. The line is still one title,
   and the accessible name says so. */

export interface CoverWords {
  readonly over: string
  readonly title: ReactNode
  readonly deck: ReactNode
  readonly info: ReactNode
}

export const cover: CoverWords = {
  over: "Kolofon — an essay",
  title: (
    <>
      <span aria-hidden="true"><b className="word-the">of Courts</b></span>{" "}
      <span className="date-ink" aria-hidden="true">
        {[...'and'].map((letter, index) => <b className={`digit-${index}`} key={index}>{letter}</b>)}
      </span>{" "}
      <span aria-hidden="true"><b className="word-gift">Collectors</b></span>
    </>
  ),
  deck: (
    <>
      In 1814, a king in Bali handed two books to a British collector.{" "}<br className="desktop" />
      This is how the archive followed them.
    </>
  ),
  info: (
    <>
    </>
  ),
}
