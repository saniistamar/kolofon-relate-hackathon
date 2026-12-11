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
      <span aria-hidden="true"><b className="word-the">Courts</b></span>{" "}
      <span className="date-ink" aria-hidden="true">
        {[...'and'].map((letter, index) => <b className={`digit-${index}`} key={index}>{letter}</b>)}
      </span>{" "}
      <span aria-hidden="true"><b className="word-gift">Collectors</b></span>
    </>
  ),
  deck: (
    <>
      A tale of Nusantara, told through connected manuscripts.<br />
      In 1814 a king in Bali gave two books away.{" "}<br className="desktop" />
      This is what the paperwork still remembers.
    </>
  ),
  info: (
    <>
      The words only set the scene. The evidence sits beside them,<br />
      a tab apiece, and a number in the words points to the tab it means.
    </>
  ),
}
