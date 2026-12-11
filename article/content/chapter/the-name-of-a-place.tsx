import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph, type GraphEdge, type GraphNode } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The name of a place: four spellings, one identifier, and the leads
   between them. Nothing merges; each spelling stays its own node. */

function Place() {
  const rows = useQuestion("place").rows
  const idRow = useQuestion("placeId").rows[0]
  const spellings = [...new Set(rows.map((row) => String(row["spelling"] ?? "")))]
  const count = new Map<string, string>()
  for (const row of rows) {
    const spelling = String(row["spelling"] ?? "")
    if (spelling.length > 0) count.set(spelling, `${Number(row["records"] ?? 0)} record${Number(row["records"] ?? 0) === 1 ? "" : "s"}`)
  }
  const identifier = String(idRow?.["identifier"] ?? "")
  const label = String(idRow?.["label"] ?? "Sumenep")
  const reaching = Number(useQuestion("placeAll").rows[0]?.["records"] ?? 0)

  const edges: Array<GraphEdge> = []
  if (identifier.length > 0) edges.push({ from: identifier, to: label, kind: "CALLED" })
  for (const row of rows) {
    const lead = typeof row["lead"] === "string" ? row["lead"] : ""
    const to = typeof row["leads_to"] === "string" ? row["leads_to"] : ""
    if (lead.length === 0 || to.length === 0) continue
    edges.push({ from: String(row["spelling"]), to, kind: lead, lead: true })
  }

  const layer = new Map<string, number>()
  if (identifier.length > 0) layer.set(identifier, 0)
  for (let pass = 0; pass < 4; pass += 1) {
    for (const edge of edges) {
      const from = layer.get(edge.from)
      if (from !== undefined && !layer.has(edge.to)) layer.set(edge.to, from + 1)
    }
  }

  const nodes: Array<GraphNode> = [
    { id: label, layer: layer.get(label) ?? 1, note: `${reaching} records reach it` },
    ...spellings.map((spelling) => {
      const caption = count.get(spelling)
      return { id: spelling, layer: layer.get(spelling) ?? 1, ...(caption === undefined ? {} : { note: caption }) }
    }),
  ]
  if (identifier.length > 0) nodes.unshift({ id: identifier, layer: 0, note: "in the gazetteer" })

  return graph({
    nodes,
    edges,
    labelEdges: true,
    legend: true,
    aria: "An identifier, the spellings of a place, and the leads that join them",
  })
}

export const theNameOfAPlace: Chapter = {
  title: "The name of a place",
  kicker: "Sumenep · 1812–1823",
  prose: (
    <>
      How do you find a court again? Through its name, and <Ref to="place">the name moves</Ref>. The catalogue
      writes Sumenep four ways: Sumanap, Samanap, Sumĕnĕp, Sumenep. Once it glosses one with another,{" "}
      <i>Sumanap [Sumĕnĕp]</i>, and that gloss is a bridge. From it a spelling that differs only by its accents
      folds into the next, until the four agree on a single place.
    </>
  ),
  evidence: (
    <>
      <Evidence id="place" label="the name of a place">
        <h3>Four spellings, one identifier</h3>
        <Place />
        <Note>
          The dotted lines are leads: a gloss in the catalogue's own brackets, and a fold that drops the
          accents. Nothing merges; each spelling stays its own node.
        </Note>
        <Cypher query="place" caption="Asked for the spellings, their leads, and their records" />
        <Cypher query="placeId" caption="Asked which identifier the gazetteer gives the place" />
        <Cypher query="placeAll" caption="Asked how many records reach it, by any spelling" />
        <Source>Kolofon · British Library records, and the gazetteer of place names</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3ASumenep" target="_blank" rel="noopener">
            The spellings in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
