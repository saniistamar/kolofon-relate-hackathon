import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph, shortName, type GraphEdge, type GraphNode } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The prince: rulers known by title alone. */

function Rulers() {
  const rows = useQuestion("rulers").rows
  const records: Array<string> = []
  const titles: Array<string> = []
  const edges: Array<GraphEdge> = []
  const notes = new Map<string, string>()
  for (const row of rows) {
    const record = shortName(String(row["record"] ?? ""))
    const title = String(row["title"] ?? "")
    if (record.length === 0 || title.length === 0) continue
    if (!records.includes(record)) records.push(record)
    if (!titles.includes(title)) titles.push(title)
    const read = row["read_as"]
    const as = Array.isArray(read) ? read.map((one) => String(one)) : []
    notes.set(title, as.length > 0 ? `read as ${as.join(" · ")}` : "no reading recorded")
    edges.push({ from: record, to: title })
  }
  const nodes: Array<GraphNode> = [
    ...records.map((record) => ({ id: record, layer: 0 })),
    ...titles.map((title) => ({ id: title, layer: 1, note: notes.get(title) })),
  ]
  return graph({
    nodes,
    edges,
    aria: "The records, each joined to the ruler's title that it writes",
  })
}

export const thePrince: Chapter = {
  title: "The prince",
  kicker: "Sumenep · 1814",
  prose: (
    <>
      By the notes' own account, the copies were made from the very leaves the king had given. And they were
      translated as well: a third paper manuscript credits a translation of the <i>Rāmāyana</i> from Bali to a
      prince, furnished by the Prince of Sumanap on Madura. <Ref to="rulers">Two courts, then, and rulers known
      to the catalogue by title alone</Ref>: a Raja in Bali, a Panembahan and a Prince in Sumenep.
    </>
  ),
  evidence: (
    <>
      <Evidence id="rulers" label="the rulers">
        <h3>Three rulers, each a title</h3>
        <Rulers />
        <Note>
          No ruler carries a personal name in these records. The Prince of Sumanap is the one the catalogue reads
          as a person rather than a title: he furnished a translation, and the record says so.
        </Note>
        <Cypher query="rulers" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3ARaja%20of%20Buleleng" target="_blank" rel="noopener">
            The rulers in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
