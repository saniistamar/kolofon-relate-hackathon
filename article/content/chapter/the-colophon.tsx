import type { ReactElement } from "react"
import { Evidence } from "../../src/Evidence"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The colophon: the last leaf, and the four questions it answers. */

function LastLeaf() {
  const W = 560
  const x = 40
  const y = 22
  const w = 480
  const h = 60
  const says = ["the copyist: who", "the place: where", "the day: when", "the wish: for whom"]

  const marks: Array<ReactElement> = []
  for (let line = 0; line < says.length; line += 1) {
    const ly = y + (h / says.length) * (line + 0.5)
    marks.push(<line key={`r${line}`} x1={x + 12} y1={ly + 5} x2={x + w - 12} y2={ly + 5} stroke="#1d1613" strokeOpacity=".3" />)
    for (let gx = x + 52; gx < x + 200; gx += 8) {
      const r = ((gx * 5 + line * 7) % 9) / 9
      marks.push(r < 0.5
        ? <line key={`s${gx}-${line}`} x1={gx} y1={ly - 4} x2={gx + (r < 0.25 ? 0 : 2)} y2={ly + 3} stroke="#a6321e" strokeOpacity=".85" />
        : <circle key={`d${gx}-${line}`} cx={gx} cy={ly - 1} r="1" fill="#a6321e" fillOpacity=".8" />)
    }
    marks.push(
      <text key={`t${line}`} x={x + w - 16} y={ly + 5} textAnchor="end" style={{ font: "italic 15px var(--serif)", fill: "#211e18" }}>
        {says[line]}
      </text>,
    )
  }

  return (
    <svg
      className="leafsvg"
      viewBox={`0 0 ${W} ${y + h + 74}`}
      role="img"
      aria-label="The last leaf of a lontar: four lines, each answering a question, and no leaf after it"
    >
      <rect x={x} y={y} width={w} height={h} rx={3} fill="#f3e8d0" stroke="#211e18" strokeWidth={1.4} />
      <rect x={x} y={y + 70} width={w} height={22} rx={3} fill="#f3e8d0" stroke="#211e18" strokeWidth={1.2} strokeDasharray="4 3" />
      <circle cx={x + 30} cy={y + h / 2} r={4.5} fill="#f5efe3" stroke="#211e18" />
      <circle cx={x + w / 2} cy={y + h / 2} r={4.5} fill="#f5efe3" stroke="#211e18" />
      <circle cx={x + w - 30} cy={y + h / 2} r={4.5} fill="#f5efe3" stroke="#211e18" />
      {marks}
      <text x={x + w - 16} y={y + 86} textAnchor="end" style={{ font: "400 12px var(--sans)", fill: "#534e44" }}>
        the leaves that follow: gone, or never there
      </text>
    </svg>
  )
}

export const theColophon: Chapter = {
  title: "The colophon",
  kicker: "Bali · the book itself",
  prose: (
    <>
      A lontar usually ends with a <i>colophon</i>: a closing note in which the copyist says who he is, where he
      stood, and on what day the work was finished. It is the manuscript's account of itself, and it is where
      this project takes its name. <Ref to="last-leaf">Whether the king's law book carries one</Ref>, the
      catalogue does not say. What it carries instead is a note from its next owner.
    </>
  ),
  evidence: (
    <>
      <Evidence id="last-leaf" label="the last leaf">
        <h3>The last leaf answers four questions</h3>
        <LastLeaf />
        <Note>
          An illustration, not a transcription. Whether Add MS 12277 ends with a colophon, the catalogue does
          not say; the record begins its account of the book with the note on the cover.
        </Note>
        <Source>General knowledge: the colophon of a palm-leaf manuscript</Source>
      </Evidence>
    </>
  ),
}
