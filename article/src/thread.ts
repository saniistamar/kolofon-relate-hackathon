/* The thread: a vermilion line from the pinned sentence to the target
   of the evidence panel, drawn again whenever the page moves. With
   reduced motion it is drawn at once and still. */

export interface Thread {
  layout(): void
  destroy(): void
}

export function initThread(
  wrap: HTMLElement,
  pin: HTMLElement,
  panel: HTMLElement,
  line: SVGPathElement,
  head: SVGPathElement,
): Thread {
  const target = () => panel.querySelector<HTMLElement>(".target")
  const prose = () => wrap.querySelector<HTMLElement>(".prose")

  function layout(): void {
    const dot = target()
    const prosea = prose()
    if (!dot || !prosea) return
    const r = wrap.getBoundingClientRect()
    const a = pin.getBoundingClientRect()
    const b = dot.getBoundingClientRect()
    const mobile = window.innerWidth <= 800
    const x = a.right - r.left + 5
    const y = a.top - r.top + a.height / 2
    let X = b.left - r.left - 8
    let Y = b.top - r.top + b.height / 2
    const edge = prosea.getBoundingClientRect().right - r.left
    if (mobile) {
      const edgeX = r.width + 12
      X = b.left - r.left + b.width / 2
      Y = b.top - r.top - 9
      line.setAttribute(
        "d",
        `M${x} ${y} H${edgeX - 10} Q${edgeX} ${y} ${edgeX} ${y + 10} V${Y - 23} Q${edgeX} ${Y - 13} ${edgeX - 10} ${Y - 13} H${X + 9} Q${X} ${Y - 13} ${X} ${Y}`,
      )
    } else if (x < edge - 10) {
      /* Exit through the clear gutter, just above the next line of type. */
      const base = y + 3
      line.setAttribute(
        "d",
        `M${x} ${y} Q${x + 5} ${base} ${x + 14} ${base} H${edge + 5} C${edge + 55} ${base} ${X - 63} ${Y} ${X} ${Y}`,
      )
    } else {
      line.setAttribute("d", `M${x} ${y} C${x + 60} ${y} ${X - 60} ${Y} ${X} ${Y}`)
    }
    head.setAttribute("transform", `translate(${X} ${Y}) rotate(${mobile ? 90 : 0})`)
  }

  const ro = new ResizeObserver(layout)
  ro.observe(wrap)
  ro.observe(panel)
  if (pin.parentElement) ro.observe(pin.parentElement)
  const prosea = prose()
  if (prosea) ro.observe(prosea)
  window.addEventListener("resize", layout)
  document.fonts?.addEventListener("loadingdone", layout)
  document.fonts?.ready.then(() => layout())
  const visibility = new IntersectionObserver(
    (entries) => {
      if (entries[0]?.isIntersecting) layout()
    },
    { rootMargin: "100px" },
  )
  visibility.observe(wrap)
  layout()
  return {
    layout,
    destroy() {
      ro.disconnect()
      visibility.disconnect()
      window.removeEventListener("resize", layout)
      document.fonts?.removeEventListener("loadingdone", layout)
    },
  }
}
