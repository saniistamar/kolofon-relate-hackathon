import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph, recordOf, shortName } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* Explore: the open store, its size, and three doors into it. */

const EXPLORER = "https://kolofon-explorer.pages.dev/"

/* Everything the two gift records name, at a glance. */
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
  const records = new Map<string, string>()
  for (const row of kept) {
    const raw = String(row["record"] ?? "")
    const record = shortName(raw)
    if (record.length > 0 && !records.has(record)) records.set(record, raw)
  }
  const edges = [...new Set(kept.map((row) => `${shortName(String(row["record"]))}|${String(row["name"])}`))]
    .map((key) => {
      const [from, to] = key.split("|")
      return { from: from ?? "", to: to ?? "" }
    })
  return graph({
    nodes: [
      ...[...records].map(([, raw]) => ({ ...recordOf(raw), layer: 0, mark: "gift" as const })),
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

export const explore: Chapter = {
  title: "Explore",
  kicker: "The store · your turn",
  prose: (
    <>
      <p>
        This essay only tells one story of many.{" "}
        <Ref to="open">From the Raja's gift, every name is a door</Ref>.
        Or choose any door you like!
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="open" label="name the frontier">
        <h3>Name the frontier</h3>
        <Open />
        <Note>
          Ten lines each a found name. Pick one (or ten), then <i>expand</i>.
        </Note>
        <Cypher query="open" caption="Asked for everything the king's records name" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href={EXPLORER} target="_blank" rel="noopener">Open the explorer</a>
        </Links>
      </Evidence>
    </>
  ),
}
