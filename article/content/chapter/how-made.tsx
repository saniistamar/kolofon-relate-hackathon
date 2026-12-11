import { Evidence } from "../../src/Evidence"
import { Bars } from "../../src/parts/Bars"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* How this was made: the five catalogues, and the one place they meet. */

export const howMade: Chapter = {
  title: "How this was made",
  kicker: "The catalogue · 2026",
  prose: (
    <>
      Every red thread in this article left a paragraph and landed on one question put to the records. That is
      the whole method. <Ref to="world">We brought five catalogues into one place</Ref>: the British Library's
      records, the manuscripts described by DREAMSEA, the Balinese Wikisource, Wikidata, and a gazetteer of
      place names. Nothing was joined by hand. Every spelling stayed as the catalogue printed it, and every
      <i>same</i> carries the reason it was held.
    </>
  ),
  evidence: (
    <>
      <Evidence id="world" label="what it was asked of">
        <h3>What this page was asked of</h3>
        <Bars query="world" label="dataset" value="records" />
        <Note>
          One store, five catalogues, and a gazetteer. Every count on this page is a question put to it, printed
          under the answer that used it.
        </Note>
        <Cypher query="world" caption="Asked what the store holds, by dataset" />
        <Source>Kolofon · the store, by dataset</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/" target="_blank" rel="noopener">Open the explorer</a>
        </Links>
      </Evidence>
    </>
  ),
}
