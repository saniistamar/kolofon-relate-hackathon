/* The stage: native scroll moves through one sticky reading stage.
   Markers are addressable, so the rail, the step controls and the
   chapter index can jump to a step. Only the active step is visible and
   interactive; the others are inert.

   The numbers are the design sheet's: the last fifth of a step turns
   the page, a chapter boundary scatters its title, and the copy lifts
   and fades as it leaves. */

export type Jump = (chapter: number, navigate: (instant: boolean) => void) => boolean

export function createStage(article: HTMLElement, onStep: (index: number) => void): { dispose(): void; jump: Jump } {
  const found = article.querySelector<HTMLElement>(".reader")
  if (found === null) throw new Error("the story has no stage")
  const stage: HTMLElement = found
  const slides = [...stage.querySelectorAll<HTMLElement>(".beat")]
  const markers = [...article.querySelectorAll<HTMLElement>(".marker")]
  const headings = [...stage.querySelectorAll<HTMLElement>(".chapter-title")]
  const clamp = (n: number) => Math.max(0, Math.min(1, n))
  const hasBoundary = (index: number) => {
    const next = slides[index + 1]
    return next !== undefined && slides[index]?.dataset["chapter"] !== next.dataset["chapter"]
  }
  const spread = "--chapter-spread"

  let flight: Animation | null = null
  let arrival: number | null = null
  let frame: number | null = null
  let offsets: number[] = []
  let needsMeasure = true
  let current = -1
  let pinned = false
  let until = 0

  function render(): void {
    frame = null
    if (needsMeasure) {
      offsets = markers.map((marker) => marker.offsetTop)
      needsMeasure = false
    }
    const y = -article.getBoundingClientRect().top
    let base = 0
    for (let i = 0; i < offsets.length; i += 1) {
      if ((offsets[i] ?? 0) <= y + 0.5) base = i
      else break
    }
    const length = (offsets[base + 1] ?? (offsets[base] ?? 0) + window.innerHeight) - (offsets[base] ?? 0)
    const progress = clamp((y - (offsets[base] ?? 0)) / Math.max(1, length))
    const index = Math.min(slides.length - 1, base + Number(progress >= 0.84))
    const slide = slides[index]
    if (slide === undefined) return
    const chapter = Number(slide.dataset["chapter"])
    const changed = index !== current
    if (changed) {
      slides.forEach((element, i) => {
        element.classList.toggle("active", i === index)
        element.inert = i !== index
      })
      headings.forEach((element, i) => {
        element.hidden = i !== chapter - 1
      })
      if (current >= 0) {
        const previous = slides[current]
        if (previous !== undefined) {
          const finding = previous.querySelector<HTMLElement>(".finding")
          if (finding !== null) finding.scrollTop = 0
          if (previous.dataset["chapter"] !== slide.dataset["chapter"]) flight?.cancel()
        }
      }
      current = index
      if (arrival === chapter) {
        arrival = null
        const heading = headings[chapter - 1]
        if (heading !== undefined) {
          flight = heading.animate(
            [{ [spread]: 0.86 }, { [spread]: 0 }] as Keyframe[],
            { duration: 460, easing: "cubic-bezier(.22,.72,.22,1)" },
          )
        }
      }
      until = performance.now() + 420
    }
    /* The rail and the masthead mark a chapter only while the stage is
       under the reader. On the cover they mark none. */
    const nowPinned = stage.getBoundingClientRect().top <= 1
    if (changed || nowPinned !== pinned) onStep(nowPinned ? index : -1)
    pinned = nowPinned

    /* Only the last portion of the final evidence can move this heading.
       Both sides use the same scroll range, so reversing the scroll
       reverses the scatter. */
    let scatter = 0
    if (hasBoundary(base)) {
      scatter = index === base ? clamp((progress - 0.6) / 0.24) : clamp((1 - progress) / 0.16)
    }
    const heading = headings[chapter - 1]
    if (heading !== undefined) {
      heading.style.setProperty(spread, String(scatter))
      stage.style.setProperty("--heading", `${heading.offsetHeight}px`)
    }
    /* The primer is one element for the chapter, so a step within a
       chapter never re-enters it. Its height places the panel. */
    const copy = stage.querySelector<HTMLElement>(".copy")
    if (copy !== null) stage.style.setProperty("--copy", `${copy.offsetHeight}px`)
    if (performance.now() < until) queue()
  }

  /* A jump to another chapter parts the current title before the scroll,
     then settles the new one when the stage arrives. */
  const jump: Jump = (chapter, navigate) => {
    flight?.cancel()
    arrival = null
    if (!chapter) return false
    const active = slides[current]
    const currentHeading = headings[Number(active?.dataset["chapter"]) - 1]
    const top = stage.getBoundingClientRect().top
    const destination = headings[chapter - 1]
    if (currentHeading === undefined || Math.abs(top) > 2 || currentHeading === destination) return false
    flight = currentHeading.animate([{}, { [spread]: 1 }] as Keyframe[], {
      duration: 320,
      easing: "cubic-bezier(.38,.05,.72,.55)",
      fill: "forwards",
    })
    flight.finished
      .then(() => {
        arrival = chapter
        navigate(true)
        queue()
      })
      .catch(() => undefined)
    return true
  }

  function queue(): void {
    if (frame === null) frame = requestAnimationFrame(render)
  }
  function resize(): void {
    needsMeasure = true
    queue()
  }
  function scroll(): void {
    until = Math.max(until, performance.now() + 180)
    queue()
  }

  const observer = new ResizeObserver(resize)
  observer.observe(article)
  observer.observe(stage)
  const primer = stage.querySelector<HTMLElement>(".copy")
  if (primer !== null) observer.observe(primer)
  window.addEventListener("scroll", scroll, { passive: true })
  window.addEventListener("resize", resize)
  render()

  return {
    dispose() {
      flight?.cancel()
      observer.disconnect()
      if (frame !== null) cancelAnimationFrame(frame)
      window.removeEventListener("scroll", scroll)
      window.removeEventListener("resize", resize)
      /* Reduced motion lays every step out; nothing may stay inert. */
      for (const slide of slides) slide.inert = false
    },
    jump,
  }
}
