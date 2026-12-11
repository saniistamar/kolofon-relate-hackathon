import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph, shortName } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* A year is a name: what else was written down in 1814. */

function Year() {
  const rows = useQuestion("year").rows
  const records: Array<string> = []
  for (const row of rows) {
    const record = shortName(String(row["record"] ?? ""))
    if (record.length > 0 && !records.includes(record)) records.push(record)
  }
  return graph({
    nodes: [
      ...records.map((record) => {
        const mark = record === "Add MS 12277" || record === "Add MS 12278"
          ? "gift" as const
          : ["Add MS 12321", "Add MS 12334", "Add MS 12336"].includes(record) ? "red" as const : undefined
        return { id: record, layer: 0, ...(mark === undefined ? {} : { mark }) }
      }),
      { id: "1814", layer: 1, mark: "red" as const, note: `${records.length} records` },
    ],
    edges: records.map((record) => ({ from: record, to: "1814" })),
    aria: "The records that write 1814, each joined to the year",
  })
}

export const aYearIsAName: Chapter = {
  title: "A year is a name",
  kicker: "The catalogue · 1814",
  prose: (
    <>
      One of these names is a man, and many records hang from him. One is a king, and two records hang from him.
      One is a year. <Ref to="year">A search for the man finds a collection</Ref>. A search for the king finds
      only his gift. A search for the year finds what else was written down, given or dated in 1814.
    </>
  ),
  evidence: (
    <>
      <Evidence id="year" label="the year 1814">
        <h3>The records that write 1814</h3>
        <Year />
        <Note>
          Ringed: the two lontars. Red: the paper books of Sumenep. Among the rest, a <i>Bhāratayuddha</i> copied
          by one Sastrwijaya and a <i>Rama Kĕling</i> made at Yogyakarta, both in that year.
        </Note>
        <Cypher query="year" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3A1814" target="_blank" rel="noopener">
            The year in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
