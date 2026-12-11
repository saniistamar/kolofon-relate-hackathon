import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Metric } from "../../src/parts/Metric"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph, shortName } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* A triangle: the one cycle of records citing one another. */

const LAYER: Readonly<Record<string, number>> = {
  "Add MS 12277": 0,
  "Add MS 12336": 1,
  "Add MS 12321": 2,
}

function Triangle() {
  const rows = useQuestion("notes").rows
  const cycles = useQuestion("cycles").rows
  const seen: Array<string> = []
  for (const row of rows) {
    for (const side of ["from_record", "to_record"]) {
      const record = shortName(String(row[side] ?? ""))
      if (record.length > 0 && !seen.includes(record)) seen.push(record)
    }
  }
  return (
    <>
      <Metric of="triangle of records, each citing the next, in the whole catalogue">{cycles.length}</Metric>
      {graph({
        nodes: seen.map((record) => ({
          id: record,
          layer: LAYER[record] ?? 0,
          mark: record === "Add MS 12277" ? "gift" as const : "red" as const,
        })),
        edges: rows.map((row) => ({
          from: shortName(String(row["from_record"] ?? "")),
          to: shortName(String(row["to_record"] ?? "")),
          ...(typeof row["cited_as"] === "string" ? { kind: row["cited_as"] } : {}),
        })),
        labelEdges: true,
        aria: "Three records, each citing the next by shelfmark",
      })}
    </>
  )
}

export const triangle: Chapter = {
  title: "A triangle",
  kicker: "Sumenep · 1814",
  prose: (
    <>
      Put it as a question, and the catalogue answers before anyone reads it.{" "}
      <Ref to="triangle">Which records cite one another</Ref>, each reaching the next and the last reaching the
      first? Asked across every record we hold, the answer is one triangle and no other: the law book on palm
      leaf, the paper copy, and the Prince's paraphrase. The paperwork knew the shape of this story all along. It
      was only filed crooked.
    </>
  ),
  evidence: (
    <>
      <Evidence id="triangle" label="the triangle">
        <h3>One triangle, and no other</h3>
        <Triangle />
        <Note>
          Each line is a shelfmark written inside one record's description and read as the key of another. Ask
          the same question anywhere else in the catalogue, and nothing comes back.
        </Note>
        <Cypher query="cycles" caption="Asked for records that cite one another, round" />
        <Cypher query="notes" caption="Asked which shelfmark each one writes" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277,Record%3Abritish-library%3AAdd%20MS%2012321,Record%3Abritish-library%3AAdd%20MS%2012336" target="_blank" rel="noopener">
            The three in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
