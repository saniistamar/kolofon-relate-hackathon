import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph, shortName, type GraphEdge, type GraphNode } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* How they were joined: the records that write both forms. */

function Grounds() {
  const rows = useQuestion("grounds").rows
  const hub = "John Crawfurd"
  const records: Array<string> = []
  const spellings: Array<string> = []
  const edges: Array<GraphEdge> = []
  for (const row of rows) {
    const record = shortName(String(row["record"] ?? ""))
    const spelling = String(row["spelling"] ?? "")
    if (record.length === 0 || spelling.length === 0) continue
    if (!records.includes(record)) records.push(record)
    if (!spellings.includes(spelling)) spellings.push(spelling)
    edges.push({ from: record, to: spelling })
    edges.push({ from: record, to: hub })
  }
  const nodes: Array<GraphNode> = [
    ...records.map((record) => ({ id: record, layer: 0, mark: "gift" as const })),
    ...spellings.map((spelling) => ({ id: spelling, layer: 1 })),
    { id: hub, layer: 1, mark: "red" },
  ]
  return graph({
    nodes,
    edges,
    aria: "The records that write a near spelling, and the full name, on the same record",
  })
}

export const howJoined: Chapter = {
  title: "How they were joined",
  kicker: "London · 1842",
  prose: (
    <>
      We read these as one man, and not by guesswork. <Ref to="grounds">A near spelling is joined to the main
      one only when the records vouch for it</Ref>: when a single record writes both forms. <i>J. Crawfurd</i>{" "}
      is held because Add MS 12277 writes it and the full name too. <i>Crawford</i> is held because Add MS 12321
      does. <i>John Crawdurd</i> is held on the other ground, that it sells manuscripts in 1842, as the
      collector did.
    </>
  ),
  evidence: (
    <>
      <Evidence id="grounds" label="what vouches for a spelling">
        <h3>The records that write both forms</h3>
        <Grounds />
        <Note>
          <i>John Crawdurd</i> is not on the drawing: no record writes it beside the full name. It is held on the
          other ground, a sale in 1842.
        </Note>
        <Cypher query="grounds" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3AJohn%20Crawfurd" target="_blank" rel="noopener">
            These records in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
