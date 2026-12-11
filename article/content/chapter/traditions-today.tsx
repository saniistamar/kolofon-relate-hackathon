import { useQuestion } from "../../src/data"
import { count } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Bars } from "../../src/parts/Bars"
import { Cite } from "../../src/parts/Cite"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Metric } from "../../src/parts/Metric"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* Traditions today: what the archives can see of the tradition still
   moving. Copies still dated in this century; Balinese lontar copied
   within living memory; leaves still being transcribed; the same old
   works on three shelves; and the books kept far apart. */

const LEAF = "https://en.wikipedia.org/wiki/Palm-leaf_manuscript"
const MAKING = "https://id.wikipedia.org/wiki/Lontar"

/* The manuscripts DREAMSEA dates to this century, by the place they sit:
   a bar, a count, and the years and the support in words. */
function Century() {
  const rows = useQuestion("century").rows
  const total = rows.reduce((sum, row) => sum + Number(row["copies"] ?? 0), 0)
  const palm = rows.reduce((sum, row) => sum + Number(row["on_palm"] ?? 0), 0)
  const max = Math.max(1, ...rows.map((row) => Number(row["copies"] ?? 0)))
  return (
    <>
      <Metric of={`manuscripts dated to this century; ${count(palm)} on palm leaf`}>{count(total)}</Metric>
      <div className="copies">
        {rows.map((row) => {
          const place = String(row["place"] ?? "")
          /* the province in brackets is kept for the pointer, not the row */
          const shown = place.split(" (")[0] ?? place
          const copies = Number(row["copies"] ?? 0)
          const onPalm = Number(row["on_palm"] ?? 0)
          const first = String(row["first"] ?? "")
          const last = String(row["last"] ?? "")
          return (
            <div key={place} title={place}>
              <span>{shown}</span>
              <b className={onPalm > 0 ? "palm" : ""} style={{ width: `${(copies / max) * 100}%` }} />
              <span>{copies}</span>
              <span>{onPalm > 0 ? `${onPalm} on palm · ` : ""}{first === last ? first : `${first}–${last}`}</span>
            </div>
          )
        })}
      </div>
      <p className="who">A red bar is a place where palm leaf is still being written on</p>
    </>
  )
}

/* The Balinese Wikisource at work: every leaf carries text, and every leaf
   was touched in the last few years. */
function Leaves() {
  const touched = useQuestion("wsTouched").rows[0]
  const scans = useQuestion("archive").rows.find((row) => row["gave"] === "scans")
  return (
    <>
      <Metric of={`leaves, each carrying a transcription, from ${count(Number(scans?.["n"] ?? 0))} scans`}>
        {count(Number(touched?.["leaves"] ?? 0))}
      </Metric>
      <Bars query="wsState" label="state" value="leaves" red="validated" wide />
    </>
  )
}

export const traditionsToday: Chapter = {
  title: "Traditions Today",
  kicker: "Bali and beyond · now",
  prose: (
    <>
      <p>
        A palm-leaf book does not last. Sooner or later it has to be copied, or it is lost.
        <Cite href={LEAF} mark="W" title="Wikipedia: Palm-leaf manuscript" /> In Bali the copying has not
        stopped: lontar are still made there, and still written.
        <Cite href={MAKING} mark="W" title="Wikipedia: Lontar" />
        <Cite href={LEAF} mark="W" title="Wikipedia: Palm-leaf manuscript" />
      </p>
      <p>
        The archives can see it happen.{" "}
        In this century, palm-leaf books have been copied <Ref to="century">in Lombok, in Indramayu and in
        Luang Prabang</Ref>. And{" "}
        on the <Ref to="wikisource">Balinese Wikisource, volunteers are transcribing a whole library of
        scanned leaves</Ref>, one page at a time.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="century" label="copied in this century">
        <h3>Still being copied</h3>
        <Century />
        <Cypher query="century" />
        <Source>DREAMSEA · the copying date and the place of each manuscript</Source>
      </Evidence>
      <Evidence id="wikisource" label="still being read">
        <h3>A library, one page at a time</h3>
        <Leaves />
        <Cypher query="wsState" caption="Asked how far the proofreading has gone" />
        <Cypher query="wsTouched" caption="Asked when a leaf was last touched" />
        <Source>Balinese Wikisource · every scanned leaf and its proofreading</Source>
        <Links>
          <a href="https://ban.wikisource.org/" target="_blank" rel="noopener">The Balinese Wikisource</a>
        </Links>
      </Evidence>
    </>
  ),
}
