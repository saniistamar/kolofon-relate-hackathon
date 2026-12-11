import { useData, useQuestion } from "../../src/data"
import { count } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Metric } from "../../src/parts/Metric"
import { Pie } from "../../src/parts/Pie"
import { Quote } from "../../src/parts/Quote"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* A shelf in London: the purchase, the collection it came from, and what
   the archive does and does not remember of it. */

const AT = "https://kolofon-explorer.pages.dev/#sel=Record:british-library%3AAdd%20MS%2012277,Record:british-library%3AAdd%20MS%2012278"

function Shelf() {
  const { shelf } = useData()
  const tally = [0, 0, 0, 0, 0]
  for (const square of shelf) tally[square.c] = (tally[square.c] ?? 0) + 1
  return (
    <>
      <div className="shelf" role="img" aria-label={`${shelf.length} records of the British Library, one square each`}>
        {shelf.map((square) => (
          <i key={square.r} className={`c${square.c}${square.m === "" ? "" : ` m-${square.m}`}`} />
        ))}
      </div>
      <div className="legend">
        <span><i style={{ background: "var(--red)" }} />Crawfurd named · {count(tally[1] ?? 0)}</span>
        <span><i style={{ background: "var(--ink)" }} />Mackenzie named · {count(tally[2] ?? 0)}</span>
        <span><i style={{ boxShadow: "inset 0 0 0 1.5px var(--ink)" }} />Raffles named · {count(tally[3] ?? 0)}</span>
        <span><i style={{ background: "linear-gradient(90deg,var(--red) 50%,var(--ink) 50%)" }} />two of them · {count(tally[4] ?? 0)}</span>
        <span><i style={{ background: "#ddd4c2" }} />none of them · {count(tally[0] ?? 0)}</span>
      </div>
    </>
  )
}

function ShelfSize() {
  const bought = useQuestion("shelf").rows[0]?.["records"]
  const all = useQuestion("shelfAll").rows[0]?.["records"]
  return <Metric of={`of ${count(Number(all ?? 0))} records carry it in their acquisition field`}>{count(Number(bought ?? 0))}</Metric>
}

export const aShelfInLondon: Chapter = {
  title: "A Shelf in London",
  kicker: "London · 1842",
  prose: (
    <>
      <p>
        The books stayed with Crawfurd for twenty-eight years. Then, in 1842,{" "}
        the British Museum <Ref to="purchase">bought them</Ref>, and they have been in London ever since.
      </p>
      <p>
        The package was much larger than two books, as Mr Crawfurd had sold an entire collection, producing
        over <Ref to="shelf">a hundred records</Ref> that now rest in the British Library, in the {" "}
        <Ref to="scripts">archive</Ref> of Malay and Indonesian manuscripts.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="purchase" label="the purchase" graph="purchase">
        <h3>Two records of one event</h3>
        <Graph query="purchase" from="record" to="name" records="gift" red={["1842"]} />
        <Quote record="Add MS 12277">Purchased from John Crawfurd, 1842</Quote>
        <p className="who">Add MS 12277 and Add MS 12278 · source of acquisition</p>
        <Quote record="Add MS 18578">Purchased from John Crawfurd in 1842, but received in the British Museum on 25 March 1851.</Quote>
        <p className="who">Add MS 18578 · a dictionary from the same collection</p>
        <Cypher query="purchase" />
        <Source>British Library archive · source of acquisition, on two records and on Add MS 18578</Source>
        <Links>
          <a href={AT} target="_blank" rel="noopener">Open both in the explorer</a>
        </Links>
      </Evidence>
      <Evidence id="shelf" label="donors">
        <h3>Collection donors</h3>
        <ShelfSize />
        <Shelf />
        <Quote record="Add MS 12277">Collection of Oriental Manuscripts purchased from John Crawford, Esq.</Quote>
        <p className="who">Add MS 12277 · the collection's own title, as the archive prints it</p>
        <Cypher query="shelf" caption="Asked how many carry the purchase" />
        <Cypher query="shelfAll" caption="Asked how many records the archive holds" />
        <Source>British Library archive · every record</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3AJohn%20Crawfurd" target="_blank" rel="noopener">
            The purchase in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="scripts" label="scripts and origins">
        <h3>Scripts and origins</h3>
        <p className="subhead">Script</p>
        <Pie
          query="scripts"
          label="script"
          value="records"
          red="Balinese"
          aria="The scripts of the records Crawfurd sold, by how many records carry each"
        />
        <p className="subhead">Place of origin</p>
        <Pie
          query="origin"
          label="place"
          value="records"
          red="Bali"
          omit={["not stated"]}
          aria="The places the archive names, by how many records name each"
        />
        <Cypher query="scripts" />
        <Cypher query="origin" />
        <Source>British Library archive · script, on the records of the purchase · place of origin, on every record</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012274,Record%3Abritish-library%3AAdd%20MS%2012276" target="_blank" rel="noopener">
            The two silent lontars in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
