import type { ReactNode } from "react"
import { useQuestion, useRecord } from "../../src/data"
import { count, datasetName } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Cite } from "../../src/parts/Cite"
import { Cypher } from "../../src/parts/Cypher"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Quote } from "../../src/parts/Quote"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The code and the epic: the two books of the gift, what they hold, and
   how far their texts travelled. */

const AT = "https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277,Record%3Abritish-library%3AAdd%20MS%2012278"

/* What the two books are, said outside the archive. */
const MANU = "https://en.wikipedia.org/wiki/Manusmriti"
const RAMAYANA = "https://en.wikipedia.org/wiki/Ramayana"
const KAKAWIN = "https://en.wikipedia.org/wiki/Kakawin_Ramayana"

/* The inscription, cut from the record's content note where the archive
   quotes it. The quotation closes after the full stop: 1814.' */
function Inscription() {
  const record = useRecord("Add MS 12277")
  const match = /Inscribed on the inside cover:\s*['‘’]([^'‘’]*?)\.['‘’]/.exec(record["scope_and_content"] ?? "")
  if (match === null) return <em>the archive's note carries no inscription</em>
  return (
    <>
      <blockquote>“{match[1]}”</blockquote>
      <p className="who">Inscribed on the inside cover</p>
    </>
  )
}

function LawRows() {
  const record = useRecord("Add MS 12277")
  return (
    <Rows items={[
      ["Shelfmark", "Add MS 12277"],
      ["Title", <i>{record["title"]}</i>],
      ["Language", record["language"]],
      ["Script", record["script"]],
      ["Date", record["date_range"]],
      ["Extent", record["extent"]],
    ]} />
  )
}

function EpicRows() {
  const record = useRecord("Add MS 12278")
  return (
    <Rows items={[
      ["Shelfmark", "Add MS 12278"],
      ["Title", <i>{record["title"]}</i>],
      ["Language", record["language"]],
      ["Script", record["script"]],
      ["Date", record["date_range"]],
      ["Extent", record["extent"]],
    ]} />
  )
}

/* A title cut where a clause ends, so a shelf of them fits a panel. */
function short(title: string): string {
  const cut = title.split(/,\s|\s·\s/)[0] ?? title
  return cut.length > 46 ? `${cut.slice(0, 46).trimEnd()}…` : cut
}

/* Every dataset that holds a title carrying the name of the epic or the
   code, and the titles themselves. */
function Elsewhere() {
  const rows = useQuestion("titles").rows
  const shown = 4
  return (
    <Rows items={rows.map((row): readonly [ReactNode, ReactNode] => {
      const titles = Array.isArray(row["titles"]) ? row["titles"].map(String) : []
      return [
        <>{datasetName(String(row["dataset"] ?? ""))} · {count(Number(row["records"] ?? 0))} records</>,
        <>
          {titles.slice(0, shown).map((title, index) => (
            <span key={index}><i>{short(title)}</i>{index < Math.min(titles.length, shown) - 1 ? " · " : ""}</span>
          ))}
          {titles.length > shown ? <> · and {titles.length - shown} more</> : null}
        </>,
      ]
    })} />
  )
}

export const theCodeAndTheEpic: Chapter = {
  title: "The Code and the Epic",
  kicker: "Buleleng · 1814",
  prose: (
    <>
      <p>
        The first of the Raja's gifts is the <Ref to="law"><i>Kutārak Mānawa</i></Ref>, a law book: the Hindu
        code of Manu, the <i>Manusmṛti</i>, recast in Javanese.
        <Cite href={MANU} mark="W" title="Wikipedia: Manusmriti" />
      </p>
      <p>
        The second: the <Ref to="epic"><i>Rāmāyana</i></Ref>, the great Indian epic, the story of Rama in nearly
        twenty-four thousand verses.
        <Cite href={RAMAYANA} mark="W" title="Wikipedia: Ramayana" />{" "}
        The book in Bali is the Javanese retelling of it, written in Java in the ninth and tenth centuries.
        <Cite href={KAKAWIN} mark="W" title="Wikipedia: Kakawin Ramayana" />
      </p>
      <p>
        Both are in <Ref to="filed">Old Javanese</Ref>, the classical language of the day, and both are written in Balinese
        script.
      </p>
      <p>
        Classics like these are not uncommon to be recorded onto lontar. In fact, these two <Ref to="elsewhere">appear in every archive.</Ref>
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="law" label="the law book">
        <h3>Kutārak Mānawa</h3>
        <LawRows />
        <Inscription />
        <Source>British Library archive · Add MS 12277</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277" target="_blank" rel="noopener">
            The record in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="epic" label="the epic">
        <h3>Rāmāyana</h3>
        <EpicRows />
        <Quote record="Add MS 12278">This MS is currently unstrung.</Quote>
        <p className="who">Add MS 12278 · physical characteristics</p>
        <Source>British Library archive · Add MS 12278</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012278" target="_blank" rel="noopener">
            The record in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="filed" label="language, script, title">
        <h3>Two records, filed under language, script and title</h3>
        <Graph query="script" from="record" to="name" kind="relation" records="gift" />
        <Cypher query="script" />
        <Source>British Library archive · graph projection</Source>
        <Links>
          <a href={AT} target="_blank" rel="noopener">Open both in the explorer</a>
        </Links>
      </Evidence>
      <Evidence id="elsewhere" label="the same texts">
        <h3>The same texts, on other shelves</h3>
        <Elsewhere />
        <Note>
          A record counts when a title of its own carries the name of the epic, in any spelling, or the
          code's name. The spellings are not folded: <i>Kakawin</i>, <i>Kekawin</i> and <i>Kutāra</i> sit as
          their archives printed them.
        </Note>
        <Cypher query="titles" />
        <Source>Kolofon · the titles of four datasets</Source>
      </Evidence>
    </>
  ),
}
