import type { ReactNode } from "react"
import { useData, useQuestion } from "../../src/data"
import { count, datasetName } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Bars } from "../../src/parts/Bars"
import { Cite } from "../../src/parts/Cite"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Metric } from "../../src/parts/Metric"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* Traditions today: what the archives can see of the tradition still
   moving. Copies still dated in this century; Balinese lontar copied
   within living memory; leaves still being transcribed; the same old
   works on three shelves; and the books kept far apart. */

const LEAF = "https://en.wikipedia.org/wiki/Palm-leaf_manuscript"
const MAKING = "https://id.wikipedia.org/wiki/Lontar"

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]

/* "2021-07-23T05:07:51Z", as a month and a year. */
function monthAndYear(stamp: string): string {
  const year = stamp.slice(0, 4)
  const month = MONTHS[Number(stamp.slice(5, 7)) - 1]
  return month === undefined ? stamp.slice(0, 10) : `${month} ${year}`
}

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

/* The Balinese colophons that carry a date within living memory. */
function Bali1985() {
  const rows = useQuestion("bali1985").rows
  return (
    <>
      {rows.map((row) => (
        <div key={String(row["record"])}>
          <blockquote className="colophon">{String(row["colophon"] ?? "")}</blockquote>
          <p className="who">
            DREAMSEA · manuscript {String(row["record"] ?? "").replace("dreamsea:", "")} · {String(row["support"] ?? "")}
          </p>
        </div>
      ))}
    </>
  )
}

/* Where the lontar sit and what the colophons say, read from the answers. */
function BaliNote() {
  const rows = useQuestion("bali1985").rows
  const years = [...new Set(
    rows.map((row) => /\b(19\d\d|20\d\d)\b/.exec(String(row["colophon"] ?? ""))?.[1] ?? "").filter((one) => one.length > 0),
  )]
  const places = [...new Set(rows.map((row) => String(row["place"] ?? "")).filter((one) => one.length > 0))]
  return (
    <Note>
      {rows.length} lontar at {places.join(" and ")}, in Bali. Each colophon is in Indonesian and says it is
      a copy made in {years.join(" and ")}. No name is printed here: the people who copy today are counted,
      not listed.
    </Note>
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
      <Note>
        A leaf is <i>validated</i> when a second volunteer has checked the transcription. Every leaf was last
        touched between {monthAndYear(String(touched?.["first"] ?? ""))} and{" "}
        {monthAndYear(String(touched?.["last"] ?? ""))}.
      </Note>
    </>
  )
}

/* The works that sit in three or more datasets, by the name they are
   printed under. */
function Works() {
  const rows = useQuestion("works").rows
  return (
    <div className="roomy">
      <Rows items={rows.map((row): readonly [ReactNode, ReactNode] => [
        <i>{String(row["work"] ?? "")}</i>,
        (Array.isArray(row["datasets"]) ? row["datasets"] : []).map((one) => datasetName(String(one))).join(" · "),
      ])} />
    </div>
  )
}

/* Wikidata's name for DREAMSEA is the programme's full title; the row
   takes the short one. */
const SHORT: Readonly<Record<string, string>> = { Q131868537: "DREAMSEA" }

/* Who keeps the palm-leaf manuscripts Wikidata knows, with the names of
   its identifiers. */
function Keepers() {
  const { labels } = useData()
  const rows = useQuestion("holders").rows
  const named: Record<string, string> = { ...labels, ...SHORT }
  const kept = rows.reduce((sum, row) => sum + Number(row["items"] ?? 0), 0)
  const total = Number(useQuestion("world").rows.find((row) => row["dataset"] === "wikidata")?.["records"] ?? 0)
  return (
    <>
      <Bars query="holders" label="holder" value="items" names={named} limit={8} wide red={named["Q3100067"] ?? ""} />
      <Note>
        {count(rows.length)} keepers in all, named for {count(kept)} of Wikidata's {count(total)} palm-leaf
        manuscripts. Digitisation programmes sit beside libraries and museums; each is kept as its own keeper.
      </Note>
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
        <Ref to="century">In this century, palm-leaf books have been copied in Lombok, in Indramayu and in
        Luang Prabang</Ref>; <Ref to="bali1985">in Bali, two lontar carry colophons from 1985</Ref>. And{" "}
        <Ref to="wikisource">on the Balinese Wikisource, volunteers are transcribing a whole library of
        scanned leaves</Ref>, one page at a time.
      </p>
      <p>
        The texts are the old ones. <Ref to="works">Usada, Wariga, Pangunyan Sasih</Ref> each sit in three of
        the five datasets. And they are kept far apart<Ref to="keepers" />: in Bali, in Jakarta, and in Leiden.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="century" label="copied in this century">
        <h3>Still being copied</h3>
        <Century />
        <Note>
          The rule is strict: the copying date must open with a year of this century. A range, or another
          calendar, is not counted, so the true number is higher.
        </Note>
        <Cypher query="century" />
        <Source>DREAMSEA · the copying date and the place of each manuscript</Source>
      </Evidence>
      <Evidence id="bali1985" label="Bali, 1985">
        <h3>Copied in our own time</h3>
        <Bali1985 />
        <BaliNote />
        <Cypher query="bali1985" />
        <Source>DREAMSEA · the colophons of its Balinese manuscripts</Source>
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
      <Evidence id="works" label="the same works">
        <h3>The same works, three shelves</h3>
        <Works />
        <Note>
          A work is one title, spelled as each catalogue spells it; near spellings are not folded here.
        </Note>
        <Cypher query="works" />
        <Source>Kolofon · the titles of four datasets</Source>
      </Evidence>
      <Evidence id="keepers" label="who keeps them">
        <h3>Where the palm-leaf books are</h3>
        <Keepers />
        <Cypher query="holders" />
        <Source>Wikidata · the keepers of its palm-leaf manuscripts</Source>
      </Evidence>
    </>
  ),
}
