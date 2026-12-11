import { useEffect, useRef, useState } from "react"
import { useQuestion, useRecord } from "../../src/data"
import { count } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Bars } from "../../src/parts/Bars"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Metric } from "../../src/parts/Metric"
import { Note } from "../../src/parts/Note"
import { Pair } from "../../src/parts/Pair"
import { Quoted } from "../../src/parts/Quoted"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import { YearsBetween } from "../../src/parts/YearsBetween"
import { graph, shortName } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The Sumenep court: where the pair's paperwork leads, the paper twins
   made there in the same year, the notes filed crooked, and the court
   before and after. */

const THREE = "https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277,Record%3Abritish-library%3AAdd%20MS%2012321,Record%3Abritish-library%3AAdd%20MS%2012336"

/* The two gift books, and the paper books made from them in the same year:
   the catalogue's own words under each pair. */
function Twins() {
  const law = useRecord("Add MS 12277")
  const lawPaper = useRecord("Add MS 12336")
  const epic = useRecord("Add MS 12278")
  const paper = useRecord("Add MS 12334")
  return (
    <>
      <Pair
        label="The law book"
        left={{ ref: "Add MS 12277", title: <i>{law["title"]}</i>, small: `palm leaves · Bali · ${law["date_range"]}` }}
        right={{ ref: "Add MS 12336", title: <i>{lawPaper["title"]}</i>, small: `${lawPaper["date_range"]} · Sumenep · paper` }}
        rule={["Palm leaf · Bali", "Sumenep · Paper"]}
        why="A paper copy of Add MS 12277, which is on palm leaf"
      />
      <Pair
        label="The epic"
        left={{ ref: "Add MS 12278", title: <i>{epic["title"]}</i>, small: "palm leaves · from canto 19" }}
        right={{ ref: "Add MS 12334, part Z", title: "Rama Kawi, saking Bali", small: `${paper["date_range"]} · paper · no place printed on the record` }}
        rule={["Bali · palm leaf", "Paper"]}
        why="From a copy on palm leaves given to J. C. [Crawfurd] · Cf. Add. 12278"
      />
    </>
  )
}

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

const LAYER: Readonly<Record<string, number>> = {
  "Add MS 12277": 0,
  "Add MS 12336": 1,
  "Add MS 12321": 2,
}

/* The one cycle of records citing one another. */
function Triangle() {
  const rows = useQuestion("notes").rows
  const cycles = useQuestion("cycles").rows
  const seen: Array<string> = []
  for (const row of rows) {
    for (const side of ["from_record", "to_record"]) {
      const record = shortName(String(row[side] ?? ""))
      if (record.length > 0 && !seen.includes(record)) seen.push(record)
    }
  }
  return (
    <>
      <Metric of="triangle of records, each citing the next, in the whole catalogue">{cycles.length}</Metric>
      {graph({
        nodes: seen.map((record) => ({
          id: record,
          layer: LAYER[record] ?? 0,
          mark: record === "Add MS 12277" ? "gift" as const : "red" as const,
        })),
        edges: rows.map((row) => ({
          from: shortName(String(row["from_record"] ?? "")),
          to: shortName(String(row["to_record"] ?? "")),
          ...(typeof row["cited_as"] === "string" ? { kind: row["cited_as"] } : {}),
        })),
        labelEdges: true,
        aria: "Three records, each citing the next by shelfmark",
      })}
    </>
  )
}

/* The court before Crawfurd's books: who else was given what, in the
   catalogue's own words. */
function Court() {
  const bhāratayuddha = useRecord("MSS Jav 25")
  const chronicle = useRecord("MSS Jav 31")
  const alphabets = useRecord("MSS Jav 61")
  const vocabulary = useRecord("MSS Malay A 3")
  const letter = useRecord("Or 14858")
  return (
    <div className="roomy">
      <Rows items={[
        ["Mackenzie", <>MSS Jav 25 · <i>{bhāratayuddha["title"]}</i> · {bhāratayuddha["custodial_history"]}</>],
        ["Mackenzie", <>MSS Jav 31 · <i>{chronicle["title"]}</i> · {chronicle["custodial_history"]}</>],
        ["Mackenzie", <>MSS Jav 61 · a collection of alphabets · {alphabets["source_of_acquisition"]}</>],
        ["Raffles", <>MSS Malay A 3 · <i>{vocabulary["title"]}</i> · {vocabulary["custodial_history"]}</>],
        ["The Pangeran", <>Or 14858 · <i>{letter["title"]}</i></>],
      ]} />
    </div>
  )
}

/* What DREAMSEA holds from Sumenep now, counted from its own answers. */
function TodayNote() {
  const rows = useQuestion("sumenep").rows
  const scripts = useQuestion("sumenepScript").rows
  const total = rows.reduce((sum, row) => sum + Number(row["manuscripts"] ?? 0), 0)
  const palm = rows.filter((row) => /palm/i.test(String(row["support"] ?? ""))).reduce((sum, row) => sum + Number(row["manuscripts"] ?? 0), 0)
  const inScript = (name: string): number => Number(scripts.find((row) => row["script"] === name)?.["manuscripts"] ?? 0)
  return (
    <Note>
      DREAMSEA locates {count(total)} manuscripts at Sumenep, and{" "}
      {palm === 0 ? "not one of them on palm leaf" : `${palm} of them on palm leaf`}.{" "}
      {count(inScript("Pegon"))} are in Pegon, the Arabic script as used for Javanese, and{" "}
      {count(inScript("Arabic"))} in Arabic: prayer, theology and law, on paper.
    </Note>
  )
}

export const theSumenepCourt: Chapter = {
  title: "The Sumenep Court",
  kicker: "Sumenep · 1814",
  prose: (
    <>
      <p>
        The law book's record ends with a nod:{" "}
        <Quoted record="Add MS 12277">Cf. Add. MS 12336, and Add. MS 12321</Quoted>. Follow those shelfmarks
        and you land in Sumenep, a court on the island of Madura, in the very same year.
      </p>
      <p>
        There the king's palm leaves became paper. A copy of the law book was made at Sumenep,{" "}
        <Quoted record="Add MS 12336">by the Prince of Sumanap</Quoted>; a Rama <i>saking Bali</i>, from
        Bali, was copied from leaves <Quoted record="Add MS 12334">given to J. C. [Crawfurd]</Quoted>.{" "}
        <Ref to="twins">Each of the king's books had a paper twin within the year</Ref>.
      </p>
      <p>
        The paperwork knew the shape of the story all along.{" "}
        <Ref to="triangle">Three records cite one another in a ring</Ref>, the only ring in the catalogue.
        But <Ref to="notes">two of their notes sat on the wrong books</Ref>, each on the other one.
      </p>
      <p>
        <Ref to="court">Others had reached Sumenep first</Ref>: Mackenzie was given its chronicle. And{" "}
        <Ref to="today">Sumenep still keeps manuscripts</Ref>, though no longer on palm leaf.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="twins" label="paper twins">
        <h3>Each book, twice</h3>
        <Twins />
        <Note>
          The notes join the books. They do not join hands: no record says how the palm leaves reached Madura
          inside a year.
        </Note>
        <Source>British Library catalogue · Add MS 12334, part Z; Add MS 12336</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012334,Record%3Abritish-library%3AAdd%20MS%2012336" target="_blank" rel="noopener">
            The paper books in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="notes" label="two notes">
        <h3>Which note is on which book?</h3>
        <Board />
        <Note>
          Each record says the note on the other manuscript belongs on this one, citing Ricklefs and
          Voorhoeve, who published the correction in 1977: <YearsBetween from={1814} to={1977} /> years
          after the gift.
        </Note>
        <Source>British Library catalogue · Add MS 12336 and Add MS 12321</Source>
      </Evidence>
      <Evidence id="triangle" label="the triangle">
        <h3>One triangle, and no other</h3>
        <Triangle />
        <Note>
          Each line is a shelfmark written inside one record's description and read as the key of another. Ask
          the same question anywhere else in the catalogue, and nothing comes back.
        </Note>
        <Cypher query="cycles" caption="Asked for records that cite one another, round" />
        <Cypher query="notes" caption="Asked which shelfmark each one writes" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href={THREE} target="_blank" rel="noopener">The three in the explorer</a>
        </Links>
      </Evidence>
      <Evidence id="court" label="the court">
        <h3>Who else reached the court</h3>
        <Court />
        <Note>
          Three rulers, and not one a name: a Raja in Bali, a Panembahan and a Prince in Sumenep. The court's
          own chronicle went to Mackenzie, from the son of the Panembahan.
        </Note>
        <Source>British Library catalogue · five records</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AMSS%20Jav%2025,Record%3Abritish-library%3AMSS%20Jav%2031,Record%3Abritish-library%3AMSS%20Jav%2061" target="_blank" rel="noopener">
            Mackenzie's three in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="today" label="Sumenep now">
        <h3>What Sumenep keeps now</h3>
        <Bars query="sumenep" label="support" value="manuscripts" wide />
        <TodayNote />
        <Cypher query="sumenep" caption="Asked what they are written on" />
        <Cypher query="sumenepScript" caption="Asked what script they are in" />
        <Source>DREAMSEA · the manuscripts it locates at Sumenep, and their script</Source>
        <Links>
          <a href="https://en.wikipedia.org/wiki/Pegon_script" target="_blank" rel="noopener">Pegon script, on Wikipedia</a>
        </Links>
      </Evidence>
    </>
  ),
}
