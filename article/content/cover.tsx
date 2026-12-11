import type { ReactNode } from "react"

/* The cover's words. The plate behind them is drawn from the record's own
   numbers, so no number lives here. */

export interface CoverWords {
  readonly over: string
  readonly title: ReactNode
  readonly deck: ReactNode
  readonly info: ReactNode
}

export const cover: CoverWords = {
  over: "Kolofon · an essay",
  title: <>Courts <em>and</em> Collectors</>,
  deck: (
    <>
      A tale of Nusantara, told through connected manuscripts.<br />
      In 1814 a king in Bali gave two books away.<br className="desktop" />
      This is what the paperwork still remembers.
    </>
  ),
  info: (
    <>
      The words only set the scene. The evidence sits beside them,<br />
      a tab apiece, and a red thread joins the words to the tab they mean.
    </>
  ),
}
