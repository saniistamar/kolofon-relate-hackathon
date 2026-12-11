import { useData, useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Metric } from "../../src/parts/Metric"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* One shelf in London: the two lontars among every record the catalogue
   holds, coloured by the collectors each text names. */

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
        <span><i style={{ background: "var(--red)" }} />Crawfurd named · {tally[1]}</span>
        <span><i style={{ background: "var(--ink)" }} />Mackenzie named · {tally[2]}</span>
        <span><i style={{ boxShadow: "inset 0 0 0 1.5px var(--ink)" }} />Raffles named · {tally[3]}</span>
        <span><i style={{ background: "linear-gradient(90deg,var(--red) 50%,var(--ink) 50%)" }} />two of them · {tally[4]}</span>
        <span><i style={{ background: "#ddd4c2" }} />none of them · {tally[0]}</span>
      </div>
    </>
  )
}

function ShelfSize() {
  const bought = useQuestion("shelf").rows[0]?.["records"]
  const all = useQuestion("shelfAll").rows[0]?.["records"]
  return <Metric of={`of ${String(all)} records carry it in their acquisition field`}>{String(bought ?? 0)}</Metric>
}

export const oneShelf: Chapter = {
  title: "One shelf in London",
  kicker: "London · 1842",
  prose: (
    <>
      Today both manuscripts sit in the British Library, two hundred years after the gift, among the records of
      manuscripts from the same world. <Ref to="shelf">On that shelf the two lontars are a needle</Ref>. What
      finds them again is the sentence they share with more than a hundred other records: “Purchased from John
      Crawfurd, 1842.”
    </>
  ),
  evidence: (
    <>
      <Evidence id="shelf" label="the shelf">
        <h3>How big is the shelf?</h3>
        <ShelfSize />
        <Shelf />
        <Note>
          One square is one record, in shelfmark order, coloured by the collectors its text names. The two
          lontars are ringed; the Sumenep paper books are ringed in red.
        </Note>
        <Cypher query="shelf" caption="Asked how many name Purchased, John Crawfurd and 1842" />
        <Cypher query="shelfAll" caption="Asked how many records the catalogue holds" />
        <Source>British Library catalogue · every record</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3AJohn%20Crawfurd" target="_blank" rel="noopener">
            The purchase in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
