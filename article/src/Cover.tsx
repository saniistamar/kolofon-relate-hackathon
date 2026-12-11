import { useLayoutEffect, useRef } from "react"
import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import { cover } from "../content/cover"
import { initPlate } from "./plate"
import { addressOf, type ChapterEntry } from "./store"
import type { ArticleData } from "./types"

gsap.registerPlugin(ScrollTrigger)

export interface CoverProps {
  readonly data: ArticleData
  readonly first: ChapterEntry | undefined
  readonly still: boolean
}

/* The cover: the title and the deck over the lontar, drawn from the
   record's own numbers. The plate is the page's one moving object, and
   the title parts as the reader leaves it. Under reduced motion the
   plate is still and the title does not move. */
export function Cover({ data, first, still }: CoverProps) {
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const hero = useRef<HTMLElement | null>(null)

  useLayoutEffect(() => {
    const element = canvas.current
    if (element === null) return
    const plate = data.plate
    return initPlate(element, still, plate === null
      ? undefined
      : {
        leaves: plate.leaves,
        leafMm: [plate.leafMm[0], plate.leafMm[1]],
        linesPerLeaf: plate.linesPerLeaf,
        holes: plate.holes,
      })
  }, [data.plate, still])

  useLayoutEffect(() => {
    if (still) return
    const root = hero.current
    if (root === null) return
    const context = gsap.context(() => {
      if (window.scrollY < 10) {
        gsap.from(".title > span", { yPercent: 88, opacity: 0, duration: 1.18, stagger: 0.085, ease: "expo.out" })
        gsap.from(".over,.deck,.begin,.info", { y: 12, opacity: 0, duration: 0.82, delay: 0.42, stagger: 0.11, ease: "power3.out" })
      }
      const timeline = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: root, start: "top top", end: "70% top", scrub: true, invalidateOnRefresh: true },
      })
      timeline
        .to(".title", { y: () => (root.offsetHeight * 0.6), duration: 1 }, 0)
        .to(".deck", { yPercent: -50, opacity: 0, duration: 0.19 }, 0)
        .to(".over", { autoAlpha: 0, duration: 0.14 }, 0)
        .to(".begin,.info", { autoAlpha: 0, duration: 0.14 }, 0)
        .to(".word-the", { x: "-54vw", rotation: -12, y: "-5vh", duration: 0.69, ease: "power1.in" }, 0)
        .to(".word-gift", { x: "54vw", rotation: 13, y: "-4vh", duration: 0.69, ease: "power1.in" }, 0)
      const directions: [number, number, number][] = [[-31, -39, -19], [0, 48, 24], [31, -41, -15]]
      directions.forEach(([x, y, rotation], index) => {
        timeline.to(`.digit-${index}`, { x: `${x}vw`, y: `${y}vh`, rotation, duration: 0.72, ease: "power1.in" }, 0.18 + index * 0.022)
      })
      timeline
        .to(".date-ink", { color: "#a6321e", duration: 0.3 }, 0.07)
        .to(".date-ink > b", { opacity: 0, duration: 0.26 }, 0.59)
        .to(".word-the,.word-gift", { opacity: 0, duration: 0.18 }, 0.43)
    })

    let alive = true
    void document.fonts.ready.then(() => {
      if (alive) ScrollTrigger.refresh()
    })
    return () => {
      alive = false
      context.revert()
    }
  }, [still])

  const begin = (): void => {
    if (first === undefined) return
    document.getElementById(addressOf(first))?.scrollIntoView({ behavior: "smooth" })
  }

  return (
    <section className="hero" id="cover" ref={hero}>
      <canvas className="plate" ref={canvas} aria-hidden="true" />
      <div className="intro">
        <p className="over">{cover.over}</p>
        <h1 className="title" aria-label="Of Courts and Collectors">{cover.title}</h1>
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
