import { Fragment, type CSSProperties } from "react"
import type { ChapterEntry } from "./store"

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

const lift = [-1.15, 0.46, -0.52, 0.68, -0.85, 0.29]

export interface ChapterTitleProps {
  readonly entry: ChapterEntry
  readonly hidden: boolean
}

/* The chapter's name on the stage. Every letter carries its own place
   in the fan, so a chapter boundary can scatter the title and the next
   one can settle it. The readable line is the aria-label. */
export function ChapterTitle({ entry, hidden }: ChapterTitleProps) {
  const words = entry.title.split(" ")
  return (
    <div className="chapter-title" hidden={hidden}>
      <small>{pad(entry.number)} · {entry.kicker}</small>
      <h2 aria-label={entry.title}>
        {words.map((word, wordIndex) => (
          <Fragment key={wordIndex}>
            {wordIndex > 0 && " "}
            <span className="chapter-word" aria-hidden="true">
              {Array.from(word, (letter, index) => {
                const position = (wordIndex + (index + 0.5) / word.length) / words.length
                return (
                  <span
                    key={index}
                    className="chapter-letter"
                    style={{
                      "--fan-x": 2 * position - 1,
                      "--fan-y": lift[(index + wordIndex * 3) % lift.length],
                      "--turn": (2 * position - 1) * 22 + (index % 2 ? 5 : -5),
                    } as CSSProperties}
                  >
                    {letter}
                  </span>
                )
              })}
            </span>
          </Fragment>
        ))}
      </h2>
    </div>
  )
}
