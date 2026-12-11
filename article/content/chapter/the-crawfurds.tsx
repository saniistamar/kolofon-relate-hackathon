import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The Crawfurds: one man, a scatter of spellings. */

function Family() {
  const family = useQuestion("family").rows
  const hub = String(family[0]?.["hub"] ?? "John Crawfurd")
  const own = useQuestion("hooks").rows.find((row) => row["name"] === hub)?.["records"]
  const spellings = family.filter((row) => {
    const spelling = row["spelling"]
    return typeof spelling === "string" && spelling.length > 0 && spelling !== hub
  })
  const nodes = [
    ...spellings.map((row) => {
      const name = String(row["spelling"])
      return { id: name, layer: 0, note: `${Number(row["records"])} record${Number(row["records"]) === 1 ? "" : "s"}` }
    }),
    { id: hub, layer: 1, mark: "red" as const, note: `${Number(own ?? 0)} records · as printed` },
  ]
  const edges = spellings.map((row) => ({ from: String(row["spelling"]), to: hub, lead: true }))
  return graph({
    nodes,
    edges,
    legend: true,
    aria: "The spellings, each joined by a dotted line to the name John Crawfurd",
  })
}

export const theCrawfurds: Chapter = {
  title: "The Crawfurds",
  kicker: "London · 1842",
  prose: (
    <>
      Who was Crawfurd to the catalogue? To begin with, <Ref to="spellings">not one man but a scatter of
      spellings</Ref>. He is <i>John Crawfurd</i> on the most records. He is <i>Crawfurd</i> on a few, and{" "}
      <i>J. Crawfurd</i> on fewer. Once the catalogue drops a letter and prints <i>John Crawdurd</i>. The title
      of the collection itself spells him <i>John Crawford, Esq.</i>
    </>
  ),
  evidence: (
    <>
      <Evidence id="spellings" label="the spellings">
        <h3>Four spellings, held to one name</h3>
        <Family />
        <Note>
          The dotted lines are leads, not fields: the catalogue never says the spellings are one man. Each lead
          stands on a reason, shown in the next chapter.
        </Note>
        <Cypher query="family" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3AJohn%20Crawfurd" target="_blank" rel="noopener">
            The family in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
