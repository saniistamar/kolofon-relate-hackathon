import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* Two languages, one script: what the two records file about the books. */

export const oneScript: Chapter = {
  title: "Two languages, one script",
  kicker: "Buleleng · 1814",
  prose: (
    <>
      Both books are in Old Javanese, the classical language of Java. Both are written in Balinese script. So the
      king of Bali gave away two Balinese-made books of Javanese learning: law and epic, the old inheritance of a
      neighbouring island, kept on palm leaf in a Balinese hand.{" "}
      <Ref to="filed">The catalogue files each fact on its own line</Ref>, and never once says they belong
      together.
    </>
  ),
  evidence: (
    <>
      <Evidence id="filed" label="language, script, title">
        <h3>Two records, filed under language, script and title</h3>
        <Graph query="script" from="record" to="name" kind="relation" records="gift" />
        <Note>
          Each line is a field of the catalogue. The records share three of the four names between them, and no
          line says they are a pair.
        </Note>
        <Cypher query="script" />
        <Source>British Library catalogue · script, language and title, on two records</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277,Record%3Abritish-library%3AAdd%20MS%2012278" target="_blank" rel="noopener">
            Open both in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
