import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph, shortName } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The stranger: the other Crawford, and the line nobody draws. */

function Stranger() {
  const row = useQuestion("stranger").rows[0]
  const record = shortName(String(row?.["record"] ?? "Or 5309"))
  const stranger = String(row?.["string"] ?? "Lord Crawford")
  return graph({
    nodes: [
      { id: record, layer: 0 },
      { id: stranger, layer: 1, note: "one record · 1897" },
      { id: "John Crawfurd", layer: 2, mark: "red", note: "many records" },
    ],
    edges: [{ from: record, to: stranger }],
    gap: { from: stranger, to: "John Crawfurd", text: "no record writes both" },
    aria: "One record joined to Lord Crawford; a broken line, and no line, to John Crawfurd",
  })
}

export const theStranger: Chapter = {
  title: "The stranger",
  kicker: "London · 1897",
  prose: (
    <>
      And the method knows what to leave alone. The catalogue has one more Crawford: a gift of Lord Crawford,
      half a century after the purchase. <Ref to="stranger">No record writes him beside the collector</Ref>, so
      no line is drawn. He is a different man with a similar name, and in our records he stays a stranger.
    </>
  ),
  evidence: (
    <>
      <Evidence id="stranger" label="the stranger">
        <h3>A stranger with a similar name</h3>
        <Stranger />
        <Cypher query="strangerJoin" caption="Asked for a record that names both" />
        <Cypher query="stranger" caption="Asked what the record says of the other Crawford" />
        <Note>Nothing joins the two Crawfords but a resemblance. A resemblance is not a record.</Note>
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3ALord%20Crawford" target="_blank" rel="noopener">
            The stranger in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
