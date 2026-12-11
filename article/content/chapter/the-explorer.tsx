import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph, shortName } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The explorer: everything the two records name, and the open store. */

function Open() {
  const rows = useQuestion("open").rows
  const all = rows.filter((row) => typeof row["name"] === "string" && String(row["name"]).length <= 18)
  const names: Array<string> = []
  for (const row of all) {
    const name = String(row["name"])
    if (!names.includes(name)) names.push(name)
    if (names.length >= 10) break
  }
  const kept = all.filter((row) => names.includes(String(row["name"])))
  const records = [...new Set(kept.map((row) => shortName(String(row["record"] ?? ""))))]
  const edges = [...new Set(kept.map((row) => `${shortName(String(row["record"]))}|${String(row["name"])}`))]
    .map((key) => {
      const [from, to] = key.split("|")
      return { from: from ?? "", to: to ?? "" }
    })
  return graph({
    nodes: [
      ...records.map((record) => ({ id: record, layer: 0, mark: "gift" as const })),
      ...names.map((name) => ({
        id: name,
        layer: 1,
        ...(name === "Raja of Buleleng" ? { mark: "red" as const } : {}),
      })),
    ],
    edges,
    aria: "The two gift records, each joined to the names in their sentences",
  })
}

export const theExplorer: Chapter = {
  title: "The explorer",
  kicker: "The catalogue · 2026",
  prose: (
    <>
      And the records are open. <Ref to="open">The explorer holds the same material as this page</Ref>, with
      nothing arranged for you: search for a name, grow outward from it, read the evidence on every link, find
      the path between two things. The king of Buleleng is in there, on two records. So is Lord Crawford, on one.
    </>
  ),
  evidence: (
    <>
      <Evidence id="open" label="what a name touches">
        <h3>Everything the two gift records name</h3>
        <Open />
        <Note>
          Ten of the lines between these two records and their names. The explorer draws all of them, for any
          name, and grows outward as far as you like.
        </Note>
        <Cypher query="open" caption="Asked for everything the king's records name" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/" target="_blank" rel="noopener">Open the explorer</a>
        </Links>
      </Evidence>
    </>
  ),
}
