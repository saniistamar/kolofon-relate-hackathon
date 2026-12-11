import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Metric } from "../../src/parts/Metric"
import { Note } from "../../src/parts/Note"
import { Quoted } from "../../src/parts/Quoted"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* Twenty-eight years: the gift, then the purchase. */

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

export const twentyEight: Chapter = {
  title: "Twenty-eight years",
  kicker: "London · 1842",
  prose: (
    <>
      And each record carries a second sentence, further down:{" "}
      <Quoted record="Add MS 12277">Purchased from John Crawfurd, 1842</Quoted>. The books stayed with their
      recipient for twenty-eight years. Then the British Museum bought them, with the rest of his collection,
      and they have been in London ever since. <Ref to="purchase">The purchase is a field of its own</Ref>,
      written on both records.
    </>
  ),
  evidence: (
    <>
      <Evidence id="purchase" label="the purchase">
        <h3>One sentence, on both records</h3>
        <Years />
        <Graph query="purchase" from="record" to="name" records="gift" red={["1842"]} />
        <Note>
          That the two books were bought together is not stated. It is what the shared sentence implies.
        </Note>
        <Cypher query="purchase" />
        <Source>British Library catalogue · source of acquisition, on two records</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277,Record%3Abritish-library%3AAdd%20MS%2012278" target="_blank" rel="noopener">
            Open both in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
