import { useEffect, useRef, useState } from "react"
import { Evidence } from "../../src/Evidence"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { YearsBetween } from "../../src/parts/YearsBetween"
import type { Chapter } from "../../src/types"

/* The two notes: each filed on the wrong book, and where each belongs. */

function Board() {
  const [crossed, setCrossed] = useState(false)
  const root = useRef<HTMLDivElement | null>(null)
  const wires = useRef<SVGSVGElement | null>(null)
  const onAdd = useRef<HTMLDivElement | null>(null)
  const onRama = useRef<HTMLDivElement | null>(null)
  const isLaw = useRef<HTMLDivElement | null>(null)
  const isRama = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const host = root.current
    const svg = wires.current
    if (host === null || svg === null) return
    const paint = (): void => {
      const box = host.getBoundingClientRect()
      svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`)
      const at = (element: HTMLDivElement | null) => {
        if (element === null) return undefined
        const r = element.getBoundingClientRect()
        return { x: r.left - box.left, y: r.top - box.top, w: r.width, h: r.height }
      }
      const a = at(onAdd.current)
      const b = at(onRama.current)
      const law = at(isLaw.current)
      const rama = at(isRama.current)
      if (a === undefined || b === undefined || law === undefined || rama === undefined) return
      const wire = (from: typeof a, to: typeof law): string => {
        const x1 = from.x + from.w + 6
        const y1 = from.y + from.h / 2
        const x2 = to.x - 11
        const y2 = to.y + to.h / 2
        return `M${x1} ${y1} C${x1 + 40} ${y1} ${x2 - 40} ${y2} ${x2} ${y2}`
      }
      const paths = svg.querySelectorAll("path")
      const first = paths[0]
      const second = paths[1]
      if (first !== undefined) first.setAttribute("d", wire(a, crossed ? rama : law))
      if (second !== undefined) second.setAttribute("d", wire(b, crossed ? law : rama))
    }
    paint()
    const watch = new ResizeObserver(paint)
    watch.observe(host)
    return () => watch.disconnect()
  }, [crossed])

  return (
    <div className="notes" data-mode={crossed ? "crossed" : "filed"} ref={root}>
      <div className="switch" role="group" aria-label="The notes">
        <button type="button" data-mode="filed" aria-pressed={!crossed} onClick={() => setCrossed(false)}>As filed</button>
        <button type="button" data-mode="crossed" aria-pressed={crossed} onClick={() => setCrossed(true)}>Where they belong</button>
      </div>
      <div className="board">
        <div className="side">
          <p className="sidehead">The note, and where it sits</p>
          <div className="ncard" ref={onAdd}>
            <b>on Add MS 12336</b>“Cuntara Manawa Sastra, rendered into modern Javanese by the Prince of Sumanap”
          </div>
          <div className="ncard" ref={onRama}>
            <b>on Add MS 12321</b>“from a copy on palm leaves given to me [Crawford] in 1814 by the Raja of
            Blilling [Boleleng]”
          </div>
        </div>
        <svg className="wires" ref={wires} aria-hidden="true">
          <path />
          <path />
        </svg>
        <div className="side">
          <p className="sidehead">The book it describes</p>
          <div className="ncard" ref={isLaw}><b>Add MS 12336</b>the paper copy of the law book</div>
          <div className="ncard" ref={isRama}><b>Add MS 12321</b>the Prince's paraphrase of the law book</div>
        </div>
      </div>
    </div>
  )
}

export const theTwoNotes: Chapter = {
  title: "The two notes",
  kicker: "Sumenep · 1814",
  prose: (
    <>
      And the paperwork was in the wrong place. <Ref to="notes">The paper copy of the law book carried a note
      about the Prince of Sumanap</Ref>. A manuscript of the Prince's paraphrase carried the note about the Raja
      of Buleleng. Each note belonged on the other book.
    </>
  ),
  evidence: (
    <>
      <Evidence id="notes" label="which note is on which book">
        <h3>Which note is on which book?</h3>
        <Board />
        <Note>
          Each record says that the note on the other manuscript actually belongs on this one. Ricklefs and
          Voorhoeve published the correction in 1977, <YearsBetween from={1814} to={1977} /> years after the gift.
        </Note>
        <Source>British Library catalogue · Add MS 12336 and Add MS 12321, citing Ricklefs &amp; Voorhoeve (1977), p. 178</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012336,Record%3Abritish-library%3AAdd%20MS%2012321" target="_blank" rel="noopener">
            The two records in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
