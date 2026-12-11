import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Quoted } from "../../src/parts/Quoted"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The gift: the object, and the moment. */

const EXPLORER = "https://kolofon-explorer.pages.dev/#sel=Record:british-library%3AAdd%20MS%2012277,Record:british-library%3AAdd%20MS%2012278"

export const theGift: Chapter = {
  title: "The gift",
  kicker: "Buleleng · 1814",
  prose: (
    <>
      Buleleng, on the north coast of Bali, in 1814. A king receives a visitor, John Crawfurd, and two
      palm-leaf books pass from the king's hands into his. That is the picture. <Ref to="sentences">The
      record is shorter</Ref>. For the first book it keeps one line,{" "}
      <Quoted record="Add MS 12277">Presented to John Crawfurd by the Raja of Buleleng, 1814</Quoted>.
      For the second, the same line in a different verb:{" "}
      <Quoted record="Add MS 12278">Given to John Crawfurd by the Raja of Buleleng, 1814</Quoted>.
    </>
  ),
  evidence: (
    <>
      <Evidence id="sentences" label="the two sentences">
        <h3>Two records, the same three names</h3>
        <Graph query="gift" from="record" to="name" records="gift" red={["Presented", "Given"]} legend />
        <Note>
          Each line is a name inside the catalogue's own sentence. Three names are shared. The fourth is
          the verb, and it differs: <i>Presented</i> against <i>Given</i>.
        </Note>
        <Cypher query="gift" />
        <Source>British Library catalogue · custodial history, on two records</Source>
        <Links>
          <a href={EXPLORER} target="_blank" rel="noopener">Open both in the explorer</a>
        </Links>
      </Evidence>
    </>
  ),
}
