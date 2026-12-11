import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The silences: a title, two readings, and a person nobody asked for. */

function Silence() {
  const rows = useQuestion("silence").rows
  const title = String(rows[0]?.["as_written"] ?? "Raja of Buleleng")
  const readings = [...new Set(rows.map((row) => String(row["read_as"] ?? "")).filter((one) => one.length > 0))]
  const asked = useQuestion("silencePerson").rows.length
  return graph({
    nodes: [
      { id: title, layer: 0, mark: "red" },
      ...readings.map((reading) => ({
        id: reading,
        layer: 1,
        note: `read ${Number(rows.find((row) => String(row["read_as"]) === reading)?.["mentions"] ?? 0)} time${Number(rows.find((row) => String(row["read_as"]) === reading)?.["mentions"] ?? 0) === 1 ? "" : "s"}`,
      })),
      { id: "a person", layer: 1, ghost: true, note: asked === 0 ? "asked for, and empty" : "asked for" },
    ],
    edges: readings.map((reading) => ({ from: title, to: reading, kind: "INTERPRETED_AS" })),
    labelEdges: true,
    aria: "The king's title, joined to the ways it is read, and an empty outline where a person was asked for",
  })
}

export const theSilences: Chapter = {
  title: "The silences",
  kicker: "Buleleng · 1814",
  prose: (
    <>
      A story told from catalogues should say where the catalogues stop. They stop early.{" "}
      <Ref to="silence">The king has a title and no name</Ref>. Nobody wrote where the gift took place. Nobody
      says whether the gift and the copies at Sumenep were one affair, or how the leaves travelled. The first
      eighteen cantos of the epic are gone, and no record says where.
    </>
  ),
  evidence: (
    <>
      <Evidence id="silence" label="the silences">
        <h3>A title, and no person</h3>
        <Silence />
        <Cypher query="silencePerson" caption="Asked for the king as a person" />
        <Cypher query="silence" caption="Asked how the title is read" />
        <Note>
          An empty answer is shown as an empty answer. A question the records cannot settle is never settled for
          them.
        </Note>
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3ARaja%20of%20Buleleng" target="_blank" rel="noopener">
            The king in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
