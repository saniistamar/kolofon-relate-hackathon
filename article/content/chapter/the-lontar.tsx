import type { ReactElement } from "react"
import { useData } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Field } from "../../src/parts/Field"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The lontar: the object, drawn to the record's own measure. */

/* One leaf of a lontar, at the proportions the catalogue gives: the
   length and the width in millimetres, the lines to a leaf, the holes. */
function Leaf() {
  const { plate } = useData()
  const long = plate?.leafMm[1] ?? 280
  const wide = plate?.leafMm[0] ?? 35
  const lines = plate?.linesPerLeaf ?? 4
  const holes = plate?.holes ?? 3

  const W = 560
  const x = 56
  const y = 50
  const w = 478
  const h = Math.round((w * wide) / long)
  const cy = y + h / 2
  const holeX = Array.from({ length: holes }, (_, i) => x + 30 + (i * (w - 60)) / Math.max(1, holes - 1))

  const strokes: Array<ReactElement> = []
  for (let line = 0; line < lines; line += 1) {
    const ly = y + (h / lines) * (line + 0.5)
    strokes.push(<line key={`r${line}`} x1={x + 12} y1={ly + 5} x2={x + w - 12} y2={ly + 5} stroke="#1d1613" strokeOpacity=".39" />)
    for (let gx = x + 48; gx < x + w - 18; gx += 7.5) {
      if (holeX.some((hx) => Math.abs(gx - hx) < 17)) continue
      const r = ((gx * 7 + line * 13) % 11) / 11
      if (r < 0.2) strokes.push(<circle key={`d${gx}-${line}`} cx={gx} cy={ly - 1} r="1" fill="#211e18" fillOpacity=".7" />)
      else if (r < 0.6) strokes.push(<line key={`s${gx}-${line}`} x1={gx} y1={ly - 4} x2={gx + (r < 0.4 ? 0 : 2)} y2={ly + 3} stroke="#211e18" strokeOpacity=".7" />)
      else strokes.push(<path key={`a${gx}-${line}`} d={`M${gx} ${ly + 2} q2 -6 4 0`} fill="none" stroke="#211e18" strokeOpacity=".7" />)
    }
  }

  return (
    <svg
      className="leafsvg"
      viewBox={`0 0 ${W} ${y + h + 62}`}
      role="img"
      aria-label={`One leaf of a lontar: ${long} millimetres long, ${wide} wide, ${lines} lines of writing, ${holes} holes`}
    >
      <line x1={x} y1={y - 24} x2={x + w} y2={y - 24} stroke="#958775" />
      <line x1={x} y1={y - 29} x2={x} y2={y - 19} stroke="#958775" />
      <line x1={x + w} y1={y - 29} x2={x + w} y2={y - 19} stroke="#958775" />
      <text x={x + w / 2} y={y - 31} textAnchor="middle">{long} mm, the long way</text>
      <line x1={x - 14} y1={y} x2={x - 14} y2={y + h} stroke="#958775" />
      <text x={x - 21} y={cy + 4} textAnchor="end">{wide} mm</text>
      <rect x={x} y={y} width={w} height={h} rx={3} fill="#f3e8d0" stroke="#211e18" strokeWidth={1.4} />
      {strokes}
      {holeX.map((hx) => <circle key={`h${hx}`} cx={hx} cy={cy} r={4.5} fill="#f5efe3" stroke="#211e18" />)}
      <path d={`M0 ${cy + 34} C ${x - 4} ${cy + 28}, ${x + 4} ${cy + 8}, ${holeX[0]} ${cy}`} fill="none" stroke="#a6321e" strokeWidth={2} strokeLinecap="round" />
      <circle cx={holeX[0]} cy={cy} r={2.6} fill="#a6321e" />
      <text x={(holeX[0] ?? x) + 10} y={y + h + 22}>the cord, through the left hole</text>
      <text x={x + w} y={y + h + 44} textAnchor="end">{lines} lines to a leaf · {holes} holes · letters cut, then blackened</text>
    </svg>
  )
}

export const theLontar: Chapter = {
  title: "The lontar",
  kicker: "Bali · the book itself",
  prose: (
    <>
      Before the books, the material. A <i>lontar</i> is a palm-leaf manuscript. Strips are cut from the leaf of
      the palmyra palm, dried, smoothed and ruled. The letters are not so much written as cut: the scribe
      scratches them with a stylus, then blackens the leaf with soot, and the scratches fill while the surface
      stays pale. The strips are strung on a cord, and the book opens like a slatted blind.{" "}
      <Ref to="leaf">The king's law book is a lontar</Ref>, and the catalogue measures it to the millimetre.
    </>
  ),
  evidence: (
    <>
      <Evidence id="leaf" label="one leaf, to measure">
        <h3>One leaf, to the catalogue's measure</h3>
        <Leaf />
        <Field record="Add MS 12277" name="physical_characteristics" block />
        <p className="who">Add MS 12277 · physical characteristics, as the catalogue prints them</p>
        <Note>
          The drawing is an illustration, at the record's proportions. Nobody in this project has held the
          object.
        </Note>
        <Source>British Library catalogue · Add MS 12277</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277" target="_blank" rel="noopener">
            The record in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
