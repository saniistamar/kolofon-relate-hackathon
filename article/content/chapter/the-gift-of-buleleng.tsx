import { useQuestion } from "../../src/data"
import { count } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Cite } from "../../src/parts/Cite"
import { Cypher } from "../../src/parts/Cypher"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { Timeline } from "../../src/parts/Timeline"
import { graph, recordOf, shortName, type GraphEdge, type GraphNode } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The gift of Buleleng: the object, the moment, and the two men the
   records do and do not name. */

const CRAWFURD = "https://en.wikipedia.org/wiki/John_Crawfurd"
const BULELENG = "https://en.wikipedia.org/wiki/Buleleng"
const EXPLORER = "https://kolofon-explorer.pages.dev/#sel=Record:british-library%3AAdd%20MS%2012277,Record:british-library%3AAdd%20MS%2012278"

/* The two verbs the archive uses, and nothing else. */
const RED: readonly string[] = ["Presented", "Given"]

/* What a reading called the king's title, in words. */
const READ_AS: Readonly<Record<string, string>> = {
  ruler_title: "a ruler's title",
  from_party: "the one who gave",
}

/* The two records of the gift, each captioned with the book it carries and
   the archive it came from, and the names its own sentence holds. */
function Gift() {
  const rows = useQuestion("gift").rows
  const records = new Map<string, string>()
  const titles = new Map<string, string>()
  const names: Array<string> = []
  for (const row of rows) {
    const raw = String(row["record"] ?? "")
    const record = shortName(raw)
    const name = String(row["name"] ?? "")
    const title = String(row["title"] ?? "")
    if (record.length > 0 && !records.has(record)) {
      records.set(record, raw)
      titles.set(record, title)
    }
    if (name.length > 0 && !names.includes(name)) names.push(name)
  }

  const nodes: Array<GraphNode> = [
    ...[...records].map(([record, raw]) => {
      const title = titles.get(record) ?? ""
      return {
        ...recordOf(raw),
        layer: 0,
        mark: "gift" as const,
        ...(title.length > 0 ? { note: title } : {}),
      }
    }),
    ...names.map((name) => ({
      id: name,
      layer: 1,
      ...(RED.includes(name) ? { mark: "red" as const } : {}),
    })),
  ]
  const edges: Array<GraphEdge> = rows.map((row) => ({
    from: shortName(String(row["record"] ?? "")),
    to: String(row["name"] ?? ""),
  }))

  return graph({
    nodes,
    edges,
    legend: true,
    aria: "Two records, each captioned with the book it carries, joined to the names their sentences hold",
  })
}

/* The king's title, the ways it was read, and the person nobody found. */
function Title() {
  const rows = useQuestion("silence").rows
  const title = String(rows[0]?.["as_written"] ?? "Raja of Buleleng")
  const readings = [...new Set(rows.map((row) => String(row["read_as"] ?? "")).filter((one) => one.length > 0))]
  const asked = useQuestion("silencePerson").rows.length
  return graph({
    nodes: [
      { id: title, layer: 0, mark: "red" },
      ...readings.map((reading) => {
        const times = Number(rows.find((row) => String(row["read_as"]) === reading)?.["mentions"] ?? 0)
        return { id: reading, text: READ_AS[reading] ?? reading, layer: 1, note: `read ${times} time${times === 1 ? "" : "s"}` }
      }),
      { id: "a person", layer: 1, ghost: true, note: asked === 0 ? "asked for, and empty" : "asked for" },
    ],
    edges: readings.map((reading) => ({ from: title, to: reading, kind: "INTERPRETED_AS" })),
    labelEdges: true,
    aria: "The king's title, joined to the ways it is read, and an empty outline where a person was asked for",
  })
}

/* The records that write the guest's name, read from the bake. */
function Named() {
  const row = useQuestion("hooks").rows.find((one) => one["name"] === "John Crawfurd")
  return <>{count(Number(row?.["records"] ?? 0))} records write his name</>
}

export const theGiftOfBuleleng: Chapter = {
  title: "The Gift of Buleleng",
  kicker: "Buleleng · 1814",
  prose: (
    <>
      <p>
        <Ref to="kingdom">The Kingdom of Buleleng</Ref>, on the northern coast of Bali, 1814.<Cite href={BULELENG} mark="W" title="Wikipedia: Buleleng" />{" "}
        A guest arrives at the Raja's court: <Ref to="guest">one John Crawfurd</Ref>, a British administrator with a weakness for
        manuscripts.<Cite href={CRAWFURD} mark="W" title="Wikipedia: John Crawfurd" /> {" "} He has come to accept <Ref to="sentences">a gift</Ref> from <Ref to="title">the Raja himself</Ref>:
        a pair of <strong>lontar</strong> manuscripts. One a book of law, and the other a great Epic.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="kingdom" label="the kingdom">
        <h3>A name spelled out</h3>
        <Graph query="kingdom" from="records" to="spelling" count="n" />
        <Note>
          The British Library archive contains at least four spellings of Buleleng.
        </Note>
        <Cypher query="kingdom" />
        <Source>British Library archive · four records</Source>
      </Evidence>
      <Evidence id="guest" label="John Crawfurd">
        <h3>The visitor's life</h3>
        <Timeline>
          <li><b>1783</b><span>born on Islay, Scotland</span></li>
          <li><b>1811</b><span>comes to Java with the British invasion</span></li>
          <li><b>1811–16</b><span>Resident at the court of Yogyakarta</span></li>
          <li><b>1814</b><span>the Raja of Buleleng gives him two books</span></li>
          <li><b>1816</b><span>Java returns to the Dutch; Crawfurd sails home</span></li>
          <li><b>1820</b><span>publishes his <i>History of the Indian Archipelago</i></span></li>
          <li><b>1842</b><span>sells his manuscripts to the British Museum</span></li>
          <li><b>1868</b><span>dies in London</span></li>
        </Timeline>
        <Note>
          Outside the records: the standard life of Crawfurd. Inside them, the two sentences, the purchase,
          and <Named />.
        </Note>
        <Source>Wikipedia: John Crawfurd · the British Library's records</Source>
        <Links>
          <a href={CRAWFURD} target="_blank" rel="noopener">The life of Crawfurd</a>
        </Links>
      </Evidence>
      <Evidence id="sentences" label="the gift">
        <h3>A single line each</h3>
        <Gift />
        <Note>
          Add MS 12277 says “Presented”. Add MS 12278 says “Given”.
        </Note>
        <Cypher query="gift" />
        <Source>British Library archive · custodial history, on two records</Source>
        <Links>
          <a href={EXPLORER} target="_blank" rel="noopener">Open both in the explorer</a>
        </Links>
      </Evidence>
      <Evidence id="title" label="a title, no name">
        <h3>A title, and nobody behind it</h3>
        <Title />
        <Note>
          The archive reads the words as a ruler's title and as the one who gave. Asked for the man
          himself, the answer is empty, and it is shown empty: a question the records cannot settle is never
          settled for them.
        </Note>
        <Cypher query="silencePerson" caption="Asked for the king as a person" />
        <Cypher query="silence" caption="Asked how the title is read" />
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
