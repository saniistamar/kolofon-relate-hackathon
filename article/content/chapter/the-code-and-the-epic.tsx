import type { ReactNode } from "react"
import { useQuestion, useRecord } from "../../src/data"
import { count, datasetName } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Quoted } from "../../src/parts/Quoted"
import { Quote } from "../../src/parts/Quote"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The code and the epic: the two books of the gift, what they hold, and
   how far their texts travelled. */

const AT = "https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277,Record%3Abritish-library%3AAdd%20MS%2012278"

/* The inscription, cut from the record's content note where the catalogue
   quotes it. The quotation closes after the full stop: 1814.' */
function Inscription() {
  const record = useRecord("Add MS 12277")
  const match = /Inscribed on the inside cover:\s*['‘’]([^'‘’]*?)\.['‘’]/.exec(record["scope_and_content"] ?? "")
  if (match === null) return <em>the catalogue's note carries no inscription</em>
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

/* The cantos, up to the one the text begins with: the record names it. */
function Cantos() {
  const record = useRecord("Add MS 12278")
  const match = /starts with canto (\d+)/.exec(record["scope_and_content"] ?? "")
  const begins = Number(match?.[1] ?? 0)
  if (!Number.isFinite(begins) || begins < 1) return null
  return (
    <div
      className="cantos"
      role="img"
      aria-label={`Cantos 1 to ${begins - 1} are missing. The text begins at canto ${begins}.`}
    >
      {Array.from({ length: begins }, (_, i) => (
        <b key={i} className={i === begins - 1 ? "hit" : ""}>{i + 1}</b>
      ))}
    </div>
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
        The gift was two books. The first holds the <i>Kutāra Mānawa</i>, a law book: a note on the inside
        of its cover calls it{" "}
        <Quoted record="Add MS 12277">a paraphrase of the Institutes of Menu, in the Kawi or ancient Javanese language</Quoted>.
        {" "}<Ref to="law">The code of ancient India, come to rest in Bali</Ref>.
      </p>
      <p>
        The second is the <i>Rāmāyana</i>, the great Indian epic, or a piece of it.{" "}
        <Ref to="epic">The text begins at canto nineteen</Ref>, and nobody says where the first eighteen
        went.
      </p>
      <p>
        Both are in Old Javanese, the classical language of the day, and both are written in Balinese
        script.<Ref to="filed"> Javanese learning, in a Balinese hand</Ref>. And neither text stayed in these
        two books: <Ref to="elsewhere">every archive we read holds one of them</Ref>.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="law" label="the law book">
        <h3>The law book, as the record holds it</h3>
        <LawRows />
        <Inscription />
        <Note>
          The record also cites a near-twin in another library, Leiden Or 2215, which is not among our
          records.
        </Note>
        <Source>British Library catalogue · Add MS 12277, inside front cover</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277" target="_blank" rel="noopener">
            The record in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="epic" label="the epic">
        <h3>Where the epic begins</h3>
        <Cantos />
        <EpicRows />
        <Quote record="Add MS 12278">This MS is currently unstrung.</Quote>
        <p className="who">Add MS 12278 · physical characteristics</p>
        <Note>
          The holes of its carved covers do not line up with the holes of its leaves. Nobody says what became
          of the first eighteen cantos.
        </Note>
        <Source>British Library catalogue · Add MS 12278</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012278" target="_blank" rel="noopener">
            The record in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="filed" label="language, script, title">
        <h3>Two records, filed under language, script and title</h3>
        <Graph query="script" from="record" to="name" kind="relation" records="gift" />
        <Note>
          Each line is a field of the catalogue. The records share three of the four names between them, and
          no line says they are a pair.
        </Note>
        <Cypher query="script" />
        <Source>British Library catalogue · script, language and title, on two records</Source>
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
          their catalogues printed them.
        </Note>
        <Cypher query="titles" />
        <Source>Kolofon · the titles of four datasets</Source>
      </Evidence>
    </>
  ),
}
