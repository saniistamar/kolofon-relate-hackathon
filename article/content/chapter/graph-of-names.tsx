import type { ReactNode } from "react"
import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import { graph, shortName, type GraphEdge, type GraphNode } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* Graph of names: the method, in five moves. A name is a hook; a year is
   a name; a wavering spelling is a lead, never a merge; a stranger is left
   alone; a place is found through every way it is spelled. */

/* The five records of this story that write the year, and where they sit in it. */
const STORY: ReadonlyArray<readonly [string, string]> = [
  ["Add MS 12277", "the gift"],
  ["Add MS 12278", "the gift"],
  ["Add MS 12321", "Sumenep"],
  ["Add MS 12334", "Sumenep"],
  ["Add MS 12336", "Sumenep"],
]

/* A name, and the records that hang from it. */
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

/* A title cut where a clause ends, so a row stays a row. */
function short(title: string): string {
  const cut = title.split(/,\s/)[0] ?? title
  return cut.length > 40 ? `${cut.slice(0, 40).trimEnd()}…` : cut
}

/* The rest of the year's records, in a note: the list would be a wall. */
function YearNote({ rest }: { readonly rest: number }) {
  return (
    <Note>
      And {rest} more: a diary of the Sultan of Bone, a Rama Kĕling made at Yogyakarta, a Bhāratayuddha,
      letters and fragments of hikayats. A search for the man finds a collection; a search for the king finds
      only his gift; a search for the year finds what else was written down, given or dated in it.
    </Note>
  )
}

/* The year, and every record that writes it: one bead a record, the five
   of this story filled. A fan of seventeen lines cannot be read, so the
   records are listed and named instead. */
function Year() {
  const rows = useQuestion("year").rows
  const titles = new Map<string, string>()
  for (const row of rows) {
    const record = shortName(String(row["record"] ?? ""))
    const title = Array.isArray(row["title"]) ? row["title"].map(String).join(", ") : ""
    if (record.length > 0 && !titles.has(record)) titles.set(record, title)
  }
  const records = [...titles.keys()]
  const inStory = (record: string): boolean => STORY.some(([one]) => one === record)
  const rest = records.filter((record) => !inStory(record)).length
  return (
    <>
      <div
        className="year"
        role="img"
        aria-label={`${records.length} records write the year; ${STORY.length} of them belong to this story`}
      >
        <span className="hub">1814</span>
        <span className="beads">
          {records.map((record) => <i key={record} className={inStory(record) ? "hit" : ""} />)}
        </span>
      </div>
      <p className="who">{records.length} records write it · the filled beads are this story's</p>
      <Rows items={STORY.map(([record, where]): readonly [string, ReactNode] => [
        record,
        <><i>{short(titles.get(record) ?? "")}</i> · {where}</>,
      ])} />
      <YearNote rest={rest} />
    </>
  )
}

/* The spellings, each joined by a dotted line to the name John Crawfurd. */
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

/* The other Crawford, and the line nobody draws. */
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

/* Four spellings, one identifier, and the leads between them. Nothing
   merges; each spelling stays its own node. */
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

export const graphOfNames: Chapter = {
  title: "Graph of Names",
  kicker: "The records · how they were read",
  prose: (
    <>
      <p>
        How was this story found? Not by reading a hundred records. A catalogue is a room of islands: each
        record knows nothing of the next. But its sentences name things, and every name is a hook.{" "}
        <Ref to="hooks">Any record that writes the same name hangs from it</Ref>.
      </p>
      <p>
        So the graph holds names, never things, and the mention is the backbone: a sentence names something,
        and the store keeps the name and the place it stands. Nothing is joined by hand. A connection is only
        ever a path through a name somebody wrote down. A year will do as well as a man:{" "}
        <Ref to="year">follow 1814</Ref>, and the gift, the copies at Sumenep and a shelf of other books come
        back together.
      </p>
      <p>
        The method knows its limits. A wavering spelling is joined by a dotted line that carries its reason
        <Ref to="spellings" />; a stranger with a similar name stays a stranger<Ref to="stranger" />; and{" "}
        <Ref to="place">a place spelled four ways</Ref> is found again through all of them.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="hooks" label="three hooks">
        <h3>Three hooks, and the records on them</h3>
        <Hooks />
        <Note>
          Each dot is a record that writes the name. The two gift records are in all three clouds, and in
          nothing else together.
        </Note>
        <Cypher query="hooks" caption="Asked how many records write each name" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3AJohn%20Crawfurd,Name%3ARaja%20of%20Buleleng,Name%3A1814" target="_blank" rel="noopener">
            The three hooks in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="year" label="the year 1814">
        <h3>The records that write the year</h3>
        <Year />
        <Cypher query="year" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3A1814" target="_blank" rel="noopener">
            The year in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="spellings" label="the Crawfurds">
        <h3>Four spellings, held to one name</h3>
        <Family />
        <Note>
          The dotted lines are leads, not fields: the catalogue never says the spellings are one man. A near
          spelling is held to the name only where a single record writes both forms. <i>John Crawdurd</i>,
          which no record writes beside the full name, stands on the other ground: a sale of manuscripts
          in 1842.
        </Note>
        <Cypher query="family" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3AJohn%20Crawfurd" target="_blank" rel="noopener">
            The family in the explorer
          </a>
        </Links>
      </Evidence>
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
      <Evidence id="place" label="the name of a place">
        <h3>Four spellings, one identifier</h3>
        <Place />
        <Note>
          The dotted lines are leads: a gloss in the catalogue's own brackets, and a fold that drops the
          accents. Nothing merges; each spelling stays its own node.
        </Note>
        <Cypher query="place" caption="Asked for the spellings, their leads, and their records" />
        <Cypher query="placeId" caption="Asked which identifier the gazetteer gives the place" />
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
