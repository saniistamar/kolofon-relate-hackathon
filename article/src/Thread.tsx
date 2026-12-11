import type { RefObject } from "react"
import { useEffect, useRef } from "react"

export interface ThreadProps {
  /** The chapter's own section: the pin and the panel both sit inside it. */
  readonly section: RefObject<HTMLElement | null>
  /** The number of the evidence that is open, now. */
  readonly open: number | null
}

/* The red thread: a vermilion line from the sentence that refers to an
   evidence, to the panel's target dot. Drawn on every scroll and resize,
   and hidden when the chapter is off the screen or the page is narrow
   enough that the panel sits under the words. */
export function Thread({ section, open }: ThreadProps) {
  const board = useRef<SVGSVGElement | null>(null)
  const line = useRef<SVGPathElement | null>(null)
  const tip = useRef<SVGPathElement | null>(null)

  useEffect(() => {
    const host = section.current
    if (host === null) return

    const draw = (): void => {
      const svg = board.current
      const path = line.current
      const head = tip.current
      if (svg === null || path === null || head === null) return

      const box = host.getBoundingClientRect()
      if (
        box.top > window.innerHeight * 0.62 ||
        box.bottom < window.innerHeight * 0.38 ||
        window.innerWidth <= 900
      ) {
        svg.style.visibility = "hidden"
        return
      }
      const dot = host.querySelector<HTMLElement>(".panel .target")
      const refs = Array.from(host.querySelectorAll<HTMLElement>(".ref"))
      const pin = refs.find((element) => element.dataset["ref"] === String(open)) ?? refs[0]
      if (dot === null || pin === undefined) {
        svg.style.visibility = "hidden"
        return
      }

      svg.style.visibility = ""
      const view = `0 0 ${window.innerWidth} ${window.innerHeight}`
      if (svg.getAttribute("viewBox") !== view) svg.setAttribute("viewBox", view)

      const a = pin.getBoundingClientRect()
      const b = dot.getBoundingClientRect()
      const x = a.right + 4
      const y = a.top + a.height / 2
      const edge = host.querySelector<HTMLElement>(".prose")?.getBoundingClientRect().right ?? x
      const X = b.left - 13
      const Y = b.top + b.height / 2
      const base = y + 7
      path.setAttribute(
        "d",
        x < edge - 14
          ? `M${x} ${y} Q${x + 6} ${base} ${x + 16} ${base} H${edge + 6} C${edge + 56} ${base} ${X - 63} ${Y} ${X} ${Y}`
          : `M${x} ${y} C${x + 60} ${y} ${X - 60} ${Y} ${X} ${Y}`,
      )
      head.setAttribute("transform", `translate(${X} ${Y})`)
    }

    draw()
    const onScroll = (): void => draw()
    window.addEventListener("scroll", onScroll, { passive: true })
    window.addEventListener("resize", onScroll)
    const watch = new ResizeObserver(draw)
    watch.observe(host)
    void document.fonts?.ready.then(draw)
    return () => {
      window.removeEventListener("scroll", onScroll)
      window.removeEventListener("resize", onScroll)
      watch.disconnect()
    }
  }, [section, open])

  return (
    <svg ref={board} className="thread" aria-hidden="true" style={{ visibility: "hidden" }}>
      <path ref={line} className="line" />
      <path ref={tip} className="head" d="M-8 -4 L0 0 -8 4" />
    </svg>
  )
}
