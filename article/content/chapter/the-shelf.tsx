import { Evidence } from "../../src/Evidence"
import { Bars } from "../../src/parts/Bars"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* What the shelf holds: the scripts of one man's collection. */

export const theShelf: Chapter = {
  title: "What the shelf holds",
  kicker: "London · 1842",
  prose: (
    <>
      One man's collection, bought in one transaction, and not a Balinese one.{" "}
      <Ref to="scripts">Most of it is in Javanese script</Ref>. Then comes Arabic, for the Malay books and the
      Qur'ans; then Buginese, for the court diaries of Bone. Four records are in Balinese script. Two carry the
      king's note. The other two say nothing at all about where they came from.
    </>
  ),
  evidence: (
    <>
      <Evidence id="scripts" label="what the shelf holds">
        <h3>Scripts on the shelf</h3>
        <Bars query="scripts" label="script" value="records" red="Balinese" />
        <Note>
          Four records are in Balinese script: the two lontars, and two more that carry no history at all. A
          record with two scripts counts under both.
        </Note>
        <Cypher query="scripts" />
        <Source>British Library catalogue · script, on the records of the purchase</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012274,Record%3Abritish-library%3AAdd%20MS%2012276" target="_blank" rel="noopener">
            The two silent lontars in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
