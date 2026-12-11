import { useEffect, useRef } from "react"
import { cover } from "../content/cover"
import { initPlate } from "./plate"
import { addressOf, type ChapterEntry } from "./store"
import type { ArticleData } from "./types"

export interface CoverProps {
  readonly data: ArticleData
  readonly first: ChapterEntry | undefined
}

/* The cover: the title and the deck over the lontar, drawn from the
   record's own numbers. The plate is the page's one moving object. */
export function Cover({ data, first }: CoverProps) {
  const canvas = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    const element = canvas.current
    if (element === null) return
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const plate = data.plate
    return initPlate(element, still, plate === null
      ? undefined
      : {
        leaves: plate.leaves,
        leafMm: [plate.leafMm[0], plate.leafMm[1]],
        linesPerLeaf: plate.linesPerLeaf,
        holes: plate.holes,
      })
  }, [data.plate])

  const begin = (): void => {
    if (first === undefined) return
    document.getElementById(addressOf(first))?.scrollIntoView({ behavior: "smooth" })
  }

  return (
    <section className="hero" id="cover">
      <canvas className="plate" ref={canvas} aria-hidden="true" />
      <div className="intro">
        <p className="over">{cover.over}</p>
        <h1 className="title">{cover.title}</h1>
        <p className="deck">{cover.deck}</p>
      </div>
      <div className="foot">
        <p className="info">{cover.info}</p>
        <button className="begin" onClick={begin}>
          Read the first chapter
          <svg width="16" height="20" viewBox="0 0 16 20" fill="none" stroke="currentColor" strokeWidth="1.4" aria-hidden="true">
            <path d="M8 2V17M2 11L8 17L14 11" />
          </svg>
        </button>
      </div>
    </section>
  )
}
