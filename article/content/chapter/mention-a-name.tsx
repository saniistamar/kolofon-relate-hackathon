import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph, shortName, type GraphEdge, type GraphNode } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The hooks: a name, and the records that hang from it. */

function Hooks() {
  const hooks = useQuestion("hooks").rows
  const gift = useQuestion("gift").rows.filter(
    (row) => !["Presented", "Given"].includes(String(row["name"] ?? "")),
  )

  const records: Array<string> = []
  for (const row of gift) {
    const record = shortName(String(row["record"] ?? ""))
    if (record.length > 0 && !records.includes(record)) records.push(record)
  }

  const nodes: Array<GraphNode> = [
    ...records.map((record) => ({ id: record, layer: 0, mark: "gift" as const })),
    ...hooks.map((row) => ({
      id: String(row["name"] ?? ""),
      layer: 1,
      note: `${Number(row["records"] ?? 0)} record${Number(row["records"] ?? 0) === 1 ? "" : "s"}`,
    })),
    ...hooks.map((row) => ({
      id: `cloud:${String(row["name"] ?? "")}`,
      layer: 2,
      cloud: Number(row["records"] ?? 0),
    })),
  ]

  const edges: Array<GraphEdge> = [
    ...gift.map((row) => ({ from: shortName(String(row["record"] ?? "")), to: String(row["name"] ?? "") })),
    ...hooks.map((row) => ({ from: String(row["name"] ?? ""), to: `cloud:${String(row["name"] ?? "")}`, noArrow: true })),
  ]

  return graph({
    nodes,
    edges,
    aria: "Two records joined to three names, and each name to as many dots as there are records that write it",
  })
}

export const mentionAName: Chapter = {
  title: "Mention a name",
  kicker: "The catalogue · 1814",
  prose: (
    <>
      Here is the whole method in one sentence: “Presented to John Crawfurd by the Raja of Buleleng, 1814.” A
      catalogue lists one item at a time. <Ref to="hooks">Every record is an island</Ref>. But the sentences on a
      record name things, and each name is a hook. Every other record that writes the same name hangs from the
      same hook.
    </>
  ),
  evidence: (
    <>
      <Evidence id="hooks" label="the hooks">
        <h3>Three hooks, and the records on them</h3>
        <Hooks />
        <Note>
          Each dot is a record that writes the name. The two gift records are in all three clouds, and in nothing
          else together.
        </Note>
        <Cypher query="hooks" caption="Asked how many records write each name" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3AJohn%20Crawfurd,Name%3ARaja%20of%20Buleleng,Name%3A1814" target="_blank" rel="noopener">
            The three hooks in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
