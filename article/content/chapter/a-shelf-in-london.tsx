import { useData, useQuestion } from "../../src/data"
import { count } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Bars } from "../../src/parts/Bars"
import { Cypher } from "../../src/parts/Cypher"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Metric } from "../../src/parts/Metric"
import { Note } from "../../src/parts/Note"
import { Quoted } from "../../src/parts/Quoted"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* A shelf in London: the purchase, the collection it came from, and what
   the catalogue does and does not remember of it. */

const AT = "https://kolofon-explorer.pages.dev/#sel=Record:british-library%3AAdd%20MS%2012277,Record:british-library%3AAdd%20MS%2012278"

/* The interval, between the two years the records name. */
function Years() {
  const gift = useQuestion("gift").rows
  const purchase = useQuestion("purchase").rows
  const years = [...gift, ...purchase]
    .map((row) => Number(row["name"]))
    .filter((n) => Number.isFinite(n))
  const from = Math.min(...years)
  const to = Math.max(...years)
  if (!Number.isFinite(from) || !Number.isFinite(to)) return null
  return <Metric of="years from the gift to the purchase">{to - from}</Metric>
}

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

/* How many records state where a manuscript came from. */
function OriginNote() {
  const rows = useQuestion("origin").rows
  const total = rows.reduce((sum, row) => sum + Number(row["records"] ?? 0), 0)
  const stated = rows.filter((row) => row["place"] !== "not stated").reduce((sum, row) => sum + Number(row["records"] ?? 0), 0)
  return (
    <Note>
      The Library states a place of origin on {count(stated)} of its {count(total)} records. For the rest,
      the record begins with the book as it arrived.
    </Note>
  )
}

function Custody() {
  const { silent } = useData()
  return (
    <>
      <Metric of={`of ${silent.total} records have a custodial history at all`}>{silent.withHistory}</Metric>
      <div className="dots" role="img" aria-label={`${silent.withHistory} of ${silent.total} records carry a custodial history`}>
        {Array.from({ length: silent.total }, (_, i) => <b key={i} className={i < silent.withHistory ? "hit" : ""} />)}
      </div>
      <div className="query">
        <div className="qhead">How it was counted <b>the field, not the graph</b></div>
        <pre>{`the field custodial_history is not empty,
on the ${silent.total} records whose acquisition reads
“Purchased from John Crawfurd, 1842”`}</pre>
      </div>
    </>
  )
}

export const aShelfInLondon: Chapter = {
  title: "A Shelf in London",
  kicker: "London · 1842",
  prose: (
    <>
      <p>
        The books stayed with Crawfurd for twenty-eight years. Then, in 1842,{" "}
        <Ref to="purchase">the British Museum bought them</Ref>, and they have been in London ever since.
      </p>
      <p>
        He sold a collection, not two books. One sentence,{" "}
        <Quoted record="Add MS 12277">Purchased from John Crawfurd, 1842</Quoted>, stands on more than a
        hundred records, and the Library files them under{" "}
        <Quoted record="Add MS 12277">Collection of Oriental Manuscripts purchased from John Crawford, Esq.</Quoted>,
        misspelling him as it does so. <Ref to="shelf">On that shelf the two lontars are a needle</Ref>.
      </p>
      <p>
        It is a shelf from everywhere: the manuscripts came from{" "}
        <Ref to="origin">Java, Sumatra, Bali, Lombok</Ref>. Most of it is in Javanese script,{" "}
        <Ref to="scripts">and only a handful in Balinese</Ref>. And the shelf remembers owners far better than
        makers: <Ref to="custody">of everything Crawfurd sold, only a few records say where a book had been
        before him</Ref>.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="purchase" label="the purchase">
        <h3>One sentence, on both records</h3>
        <Years />
        <Graph query="purchase" from="record" to="name" records="gift" red={["1842"]} />
        <Note>
          The two records do not name the buyer. A dictionary from the same collection does:{" "}
          <Quoted record="Add MS 18578">Purchased from John Crawfurd in 1842, but received in the British Museum on 25 March 1851</Quoted>.
          {" "}That the two books were bought together is not stated either. It is what the shared sentence
          implies.
        </Note>
        <Cypher query="purchase" />
        <Source>British Library catalogue · source of acquisition, on two records and on Add MS 18578</Source>
        <Links>
          <a href={AT} target="_blank" rel="noopener">Open both in the explorer</a>
        </Links>
      </Evidence>
      <Evidence id="shelf" label="the shelf">
        <h3>A needle in a long shelf</h3>
        <ShelfSize />
        <Shelf />
        <Note>
          One square is one record, in shelfmark order, coloured by the collectors its text names. The two
          lontars are ringed; the Sumenep paper books are ringed in red.
        </Note>
        <Cypher query="shelf" caption="Asked how many carry the purchase" />
        <Cypher query="shelfAll" caption="Asked how many records the catalogue holds" />
        <Source>British Library catalogue · every record</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3AJohn%20Crawfurd" target="_blank" rel="noopener">
            The purchase in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="scripts" label="what it holds">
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
      <Evidence id="origin" label="where they came from">
        <h3>A shelf from everywhere</h3>
        <Bars query="origin" label="place" value="records" red="Bali" wide />
        <OriginNote />
        <Cypher query="origin" />
        <Source>British Library catalogue · place of origin, on every record</Source>
      </Evidence>
      <Evidence id="custody" label="what it remembers">
        <h3>What the shelf remembers</h3>
        <Custody />
        <Note>
          A custodial history can be as short as an old shelf number. For the rest, the record's account of
          the book begins with the purchase.
        </Note>
        <Source>British Library catalogue · the custodial history field</Source>
      </Evidence>
    </>
  ),
}
