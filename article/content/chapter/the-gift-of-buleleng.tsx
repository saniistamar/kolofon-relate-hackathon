import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cite } from "../../src/parts/Cite"
import { Cypher } from "../../src/parts/Cypher"
import { Figure } from "../../src/parts/Figure"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Quoted } from "../../src/parts/Quoted"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { Timeline } from "../../src/parts/Timeline"
import { graph } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The gift of Buleleng: the object, the moment, and the two men the
   records do and do not name. */

const CRAWFURD = "https://en.wikipedia.org/wiki/John_Crawfurd"
const BULELENG = "https://en.wikipedia.org/wiki/Buleleng"
const COMMONS = "https://commons.wikimedia.org/wiki/File:Raja_of_Bliling.jpg"
const EXPLORER = "https://kolofon-explorer.pages.dev/#sel=Record:british-library%3AAdd%20MS%2012277,Record:british-library%3AAdd%20MS%2012278"

/* What a reading called the king's title, in words. */
const READ_AS: Readonly<Record<string, string>> = {
  ruler_title: "a ruler's title",
  from_party: "the one who gave",
}

/* The king's title, the ways it was read, and the person nobody found. */
function Title() {
  const rows = useQuestion("silence").rows
  const title = String(rows[0]?.["as_written"] ?? "Raja of Buleleng")
  const readings = [...new Set(rows.map((row) => String(row["read_as"] ?? "")).filter((one) => one.length > 0))]
  const asked = useQuestion("silencePerson").rows.length
  return graph({
    nodes: [
      { id: title, layer: 0, mark: "red" },
      ...readings.map((reading) => {
        const times = Number(rows.find((row) => String(row["read_as"]) === reading)?.["mentions"] ?? 0)
        return { id: reading, text: READ_AS[reading] ?? reading, layer: 1, note: `read ${times} time${times === 1 ? "" : "s"}` }
      }),
      { id: "a person", layer: 1, ghost: true, note: asked === 0 ? "asked for, and empty" : "asked for" },
    ],
    edges: readings.map((reading) => ({ from: title, to: reading, kind: "INTERPRETED_AS" })),
    labelEdges: true,
    aria: "The king's title, joined to the ways it is read, and an empty outline where a person was asked for",
  })
}

export const theGiftOfBuleleng: Chapter = {
  title: "The Gift of Buleleng",
  kicker: "Buleleng · 1814",
  prose: (
    <>
      <p>
        Buleleng, on the northern coast of Bali, 1814.<Cite href={BULELENG} mark="W" title="Wikipedia: Buleleng" />{" "}
        A guest arrives at the Raja's court: John Crawfurd, a British administrator with a weakness for
        manuscripts.<Cite href={CRAWFURD} mark="W" title="Wikipedia: John Crawfurd" /> He leaves carrying a
        present.
      </p>
      <p>
        The catalogue keeps the moment in a line. <Ref to="sentences">For the first book it says</Ref>{" "}
        <Quoted record="Add MS 12277">Presented to John Crawfurd by the Raja of Buleleng, 1814</Quoted>. For
        the second, the same words with the verb changed:{" "}
        <Quoted record="Add MS 12278">Given to John Crawfurd by the Raja of Buleleng, 1814</Quoted>.
      </p>
      <p>
        The king signs no name. <Ref to="title">Ask the records for the man behind the title, and nothing
        comes back</Ref>; they spell his kingdom <Ref to="kingdom">three ways</Ref>. His face reaches us
        through Crawfurd's book of 1820, <Ref to="engraving">as an engraving</Ref>.
        <Cite href={COMMONS} mark="C" title="Wikimedia Commons: the engraving" /> Crawfurd himself is easier
        to know: <Ref to="life">born on Islay, died in London</Ref>, with Java in between.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="sentences" label="the two sentences">
        <h3>Two records, the same three names</h3>
        <Graph query="gift" from="record" to="name" records="gift" red={["Presented", "Given"]} legend />
        <Note>
          Each line is a name inside the catalogue's own sentence. Three names are shared. The fourth is the
          verb, and it differs: <i>Presented</i> against <i>Given</i>. That the gift was a visit to a court is
          the picture; the record says only this.
        </Note>
        <Cypher query="gift" />
        <Source>British Library catalogue · custodial history, on two records</Source>
        <Links>
          <a href={EXPLORER} target="_blank" rel="noopener">Open both in the explorer</a>
        </Links>
      </Evidence>
      <Evidence id="title" label="a title, no name">
        <h3>A title, and nobody behind it</h3>
        <Title />
        <Note>
          The catalogue reads the words as a ruler's title and as the one who gave. Asked for the man
          himself, the answer is empty, and it is shown empty: a question the records cannot settle is never
          settled for them.
        </Note>
        <Cypher query="silencePerson" caption="Asked for the king as a person" />
        <Cypher query="silence" caption="Asked how the title is read" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3ARaja%20of%20Buleleng" target="_blank" rel="noopener">
            The king in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="kingdom" label="the kingdom, three ways">
        <h3>A kingdom under three spellings</h3>
        <Graph query="kingdom" from="records" to="spelling" count="n" legend />
        <Note>
          Four records, between them, spell the kingdom three ways. No line says the spellings are one place;
          that they are is what a reader supplies.
        </Note>
        <Cypher query="kingdom" />
        <Source>British Library catalogue · four records</Source>
      </Evidence>
      <Evidence id="engraving" label="the engraving">
        <h3>The face the records do not carry</h3>
        <Figure file="raja-of-bliling" alt="Engraving of the Raja of Bliling, seated, with two attendants">
          <b>The Raja of Bliling.</b> Engraving by W. H. Lizars after a drawing by Capt. Delafosse, in John
          Crawfurd, <i>History of the Indian Archipelago</i>, vol. 3 (1820). Public domain.
        </Figure>
        <Note>The engraving gives him a face, not a name. It is not from the Library's record.</Note>
        <Source>Wikimedia Commons · public domain</Source>
        <Links>
          <a href={COMMONS} target="_blank" rel="noopener">The engraving on Commons</a>
        </Links>
      </Evidence>
      <Evidence id="life" label="the guest">
        <h3>The visitor's life</h3>
        <Timeline>
          <li><b>1783</b><span>born on Islay, Scotland</span></li>
          <li><b>1811</b><span>comes to Java with the British invasion</span></li>
          <li><b>1811–16</b><span>Resident at the court of Yogyakarta</span></li>
          <li><b>1814</b><span>the Raja of Buleleng gives him two books</span></li>
          <li><b>1816</b><span>Java returns to the Dutch; Crawfurd sails home</span></li>
          <li><b>1820</b><span>publishes his <i>History of the Indian Archipelago</i>, with the Raja's portrait</span></li>
          <li><b>1842</b><span>sells his manuscripts to the British Museum</span></li>
          <li><b>1868</b><span>dies in London</span></li>
        </Timeline>
        <Note>
          Outside the records: the standard life of Crawfurd. The catalogue holds only the two sentences and
          the purchase.
        </Note>
        <Source>Wikipedia: John Crawfurd · the British Library's records</Source>
        <Links>
          <a href={CRAWFURD} target="_blank" rel="noopener">The life of Crawfurd</a>
        </Links>
      </Evidence>
    </>
  ),
}
