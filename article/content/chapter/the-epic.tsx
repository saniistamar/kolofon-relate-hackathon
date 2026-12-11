import { useRecord } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Quote } from "../../src/parts/Quote"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The epic: where it begins, and what is missing before it. */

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

export const theEpic: Chapter = {
  title: "The epic",
  kicker: "Buleleng · 1814",
  prose: (
    <>
      The second is the <i>Rāmāyana</i>, the great Indian epic, in a note on the manuscript “according to the
      Javanese paraphrase, in the Kawi or ancient character.” It is a fragment.{" "}
      <Ref to="fragment">The catalogue is plain about it</Ref>: the text starts with canto nineteen. Eighteen
      cantos are missing before the first word we have. We hold the back half of an epic, and nobody says where
      the front half went.
    </>
  ),
  evidence: (
    <>
      <Evidence id="fragment" label="the fragment">
        <h3>Where does the epic begin?</h3>
        <Cantos />
        <EpicRows />
        <Quote record="Add MS 12278">This MS is currently unstrung.</Quote>
        <p className="who">Add MS 12278 · physical characteristics</p>
        <Note>
          The holes of its carved covers do not line up with the holes of its leaves. Nobody says what became of
          the first eighteen cantos.
        </Note>
        <Source>British Library catalogue · Add MS 12278</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012278" target="_blank" rel="noopener">
            The record in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
