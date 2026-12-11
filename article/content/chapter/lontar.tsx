import type { ReactElement } from "react"
import { useData, useQuestion } from "../../src/data"
import { count } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Cite } from "../../src/parts/Cite"
import { Cypher } from "../../src/parts/Cypher"
import { Field } from "../../src/parts/Field"
import { Links } from "../../src/parts/Links"
import { Metric } from "../../src/parts/Metric"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* Lontar: the material, and the leaf at the end where the copyist speaks. */

const MAKING = "https://id.wikipedia.org/wiki/Lontar"
const COLOPHON = "https://en.wikipedia.org/wiki/Colophon_(publishing)"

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
      {holeX.map((hx) => <circle key={`h${hx}`} cx={hx} cy={cy} r="4.5" fill="#f5efe3" stroke="#211e18" />)}
      <path d={`M0 ${cy + 34} C ${x - 4} ${cy + 28}, ${x + 4} ${cy + 8}, ${holeX[0]} ${cy}`} fill="none" stroke="#a6321e" strokeWidth={2} strokeLinecap="round" />
      <circle cx={holeX[0]} cy={cy} r="2.6" fill="#a6321e" />
      <text x={(holeX[0] ?? x) + 10} y={y + h + 22}>the cord, through the left hole</text>
      <text x={x + w} y={y + h + 44} textAnchor="end">{lines} lines to a leaf · {holes} holes · letters cut, then blackened</text>
    </svg>
  )
}

/* The last leaf, in four lines: what a colophon is for. */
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

/* One colophon as DREAMSEA prints it, with the places a reading found in
   it marked: the act of copying, and the copyist's signature. */
function ColophonLeaf() {
  const rows = useQuestion("colophon").rows
  const text = String(rows[0]?.["colophon"] ?? "")
  if (text.length === 0) return null
  const reads = rows.map((row) => ({
    from: Number(row["at"] ?? 0),
    till: Number(row["till"] ?? 0),
    terms: Array.isArray(row["read_as"]) ? row["read_as"].map(String) : [],
  }))
  const signature = rows.find((row) => Array.isArray(row["read_as"]) && row["read_as"].includes("signature"))
  const copied = String(rows[0]?.["copied"] ?? "")
  const native = String(rows[0]?.["native"] ?? "")
  const support = String(rows[0]?.["support"] ?? "")
  const places = Array.isArray(rows[0]?.["places"]) ? rows[0]["places"].map(String) : []
  const markAt = (at: number): "sig" | "act" | undefined => {
    if (reads.some((read) => at >= read.from && at < read.till && read.terms.includes("signature"))) return "sig"
    if (reads.some((read) => at >= read.from && at < read.till)) return "act"
    return undefined
  }
  const parts: Array<{ mark: "sig" | "act" | undefined; text: string }> = []
  for (let at = 0; at < text.length; at += 1) {
    const mark = markAt(at)
    const last = parts[parts.length - 1]
    if (last !== undefined && last.mark === mark) last.text += text[at] ?? ""
    else parts.push({ mark, text: text[at] ?? "" })
  }
  return (
    <>
      <blockquote className="colophon">
        {parts.map((part, index) => part.mark === undefined
          ? <span key={index}>{part.text}</span>
          : <mark key={index} className={part.mark}>{part.text}</mark>)}
      </blockquote>
      <p className="who">{[support, ...places].filter((one) => one.length > 0).join(" · ")}</p>
      <Rows items={[
        ["Read as", <>an act of copying{signature === undefined ? "" : <> and a signature, <i>{String(signature["string"] ?? "")}</i></>}</>],
        ["Dated", <>{copied} by DREAMSEA's reckoning · <i>{native}</i> in its own</>],
      ]} />
    </>
  )
}

/* Who copied, and who paid, across the whole of one catalogue. */
function Copiers() {
  const row = useQuestion("copiers").rows[0]
  const n = (key: string): number => Number(row?.[key] ?? 0)
  return (
    <>
      <Metric of={`copyists are named, on ${count(n("copied"))} of ${count(n("manuscripts"))} manuscripts`}>
        {count(n("copyists"))}
      </Metric>
      <Metric of={`sponsors are named too, the people who paid for ${count(n("sponsored"))} of them`}>
        {count(n("sponsors"))}
      </Metric>
    </>
  )
}

/* The count of colophons, in a note of its own: a hook belongs in a
   component, not in a chapter's own JSX. */
function ColophonNote() {
  const n = Number(useQuestion("copiers").rows[0]?.["colophons"] ?? 0)
  return (
    <Note>
      DREAMSEA records {count(n)} colophons in all. A copyist writes; a sponsor pays for the leaves, or for
      the writing. DREAMSEA keeps the two apart, even where one name fills both columns.
    </Note>
  )
}

export const lontar: Chapter = {
  title: "Lontar",
  kicker: "Bali · the book itself",
  prose: (
    <>
      <p>
        Before the books, the material. A <i>lontar</i> is a palm-leaf book. Strips are cut from the leaf of
        the palmyra palm, dried, boiled and pressed, and ruled with an inked string; the letters are not so
        much written as cut, then blackened so they stand out.
        <Cite href={MAKING} mark="W" title="Wikipedia: Lontar" />{" "}
        <Ref to="leaf">The king's law book is one</Ref>, and the Library has measured it to the millimetre.
      </p>
      <p>
        A lontar often ends with a <i>colophon</i>: a short note at the last leaf about how the book came to
        be made.<Cite href={COLOPHON} mark="W" title="Wikipedia: Colophon" /> Who copied it, where, and when.
        Think of it as metadata, written by the hand that made the book.{" "}
        <Ref to="last-leaf">This project takes its name from it</Ref>.
      </p>
      <p>
        <Ref to="colophon">Here is a real one</Ref>, from Bali. And copying was never a solitary affair:{" "}
        <Ref to="copiers">in one catalogue alone, more than a thousand copyists sign their names</Ref>, and
        the sponsors who paid for the leaves are named beside them.
      </p>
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
      <Evidence id="last-leaf" label="the last leaf">
        <h3>The last leaf answers four questions</h3>
        <LastLeaf />
        <Note>
          An illustration, not a transcription. Whether Add MS 12277 ends with a colophon, the catalogue
          does not say; the record begins its account of the book with the note on the cover.
        </Note>
        <Source>General knowledge: the colophon of a book</Source>
      </Evidence>
      <Evidence id="colophon" label="a real colophon">
        <h3>The copyist, in his own words</h3>
        <ColophonLeaf />
        <Note>
          Untranslated, as DREAMSEA prints it. The dotted underline is what the catalogue's read took for the
          act of copying; the red words, for the copyist's name.
        </Note>
        <Cypher query="colophon" caption="Asked what one Balinese colophon says" />
        <Source>DREAMSEA · the colophon of one Balinese manuscript, and the read that found the copyist in it</Source>
      </Evidence>
      <Evidence id="copiers" label="who copied, who paid">
        <h3>A thousand hands</h3>
        <Copiers />
        <ColophonNote />
        <Cypher query="copiers" caption="Asked how many copyists DREAMSEA names" />
        <Source>DREAMSEA · the copyist, the sponsor and the colophon of each manuscript</Source>
      </Evidence>
    </>
  ),
}
