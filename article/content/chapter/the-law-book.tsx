import { useRecord } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The law book: what it is, and the note a later owner wrote inside it. */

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

export const theLawBook: Chapter = {
  title: "The law book",
  kicker: "Buleleng · 1814",
  prose: (
    <>
      The first book is a law book, the <i>Kutāra Mānawa</i>. A note on the inside of its front cover says what
      it is: a paraphrase of the Institutes of Menu, in the Kawi or ancient Javanese language.{" "}
      <Ref to="inscription">The Institutes of Menu are the laws of Manu</Ref>, a code of ancient India. This is
      what they became in Java.
    </>
  ),
  evidence: (
    <>
      <Evidence id="inscription" label="the inscription">
        <h3>The law book, as the record holds it</h3>
        <LawRows />
        <Inscription />
        <Note>
          The record also cites a near-twin in another library, Leiden Or 2215, which is not among our records.
        </Note>
        <Source>British Library catalogue · Add MS 12277, inside front cover</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277" target="_blank" rel="noopener">
            The record in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
