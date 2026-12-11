import { useQuestion } from "../../src/data"
import { count } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Bars } from "../../src/parts/Bars"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph, shortName } from "../../src/graph"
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

/* The whole store, counted: what it holds, and how it is joined. */
function ShapeNote() {
  const relations = useQuestion("relations").rows[0]
  const labels = useQuestion("labels").rows
  const total = labels.reduce((sum, one) => sum + Number(one["n"] ?? 0), 0)
  return (
    <Note>
      {count(total)} things in all, joined by {count(Number(relations?.["relations"] ?? 0))} relations of{" "}
      {String(relations?.["kinds"] ?? "")} kinds. A record is one entry of a dataset; a page is one leaf of a
      scan; a mention is a name's place in a sentence.
    </Note>
  )
}

/* A shelfmark in a sentence, and nothing on it. */
function Leiden() {
  const row = useQuestion("leiden").rows[0]
  const string = String(row?.["string"] ?? "Leiden Or 2215")
  const field = String(row?.["field"] ?? "scope_and_content")
  return graph({
    nodes: [
      { id: "Add MS 12277", layer: 0, mark: "gift" },
      { id: string, layer: 1, note: `in the ${field === "scope_and_content" ? "content" : field} note` },
      { id: "a book at Leiden", layer: 2, ghost: true, note: "not among our records" },
    ],
    edges: [{ from: "Add MS 12277", to: string }],
    gap: { from: string, to: "a book at Leiden", text: "no lead, no line" },
    aria: "The law book's record joined to the words Leiden Or 2215, which are joined to nothing",
  })
}

export const explore: Chapter = {
  title: "Explore",
  kicker: "The store · your turn",
  prose: (
    <>
      <p>
        This was one story out of the paperwork. There are more in there, and the records are open.{" "}
        <Ref to="open">Everything the king's two books name</Ref> is a door.{" "}
        <Ref to="shape">Behind them the store holds</Ref> a quarter of a million things, and most of them
        are names.
      </p>
      <p>
        The explorer runs on the same store as this page, with nothing arranged for you: search for a name,
        grow outward from it, read the evidence on every line, find the path between two things. The king of
        Buleleng is in there, on two records. <Ref to="leiden">So is Leiden Or 2215</Ref>, a shelfmark that
        reaches nothing here. Somebody could go and look.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="open" label="what a name touches">
        <h3>Everything the two gift records name</h3>
        <Open />
        <Note>
          Ten of the lines between these two records and their names. The explorer draws all of them, for
          any name, and grows outward as far as you like.
        </Note>
        <Cypher query="open" caption="Asked for everything the king's records name" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href={EXPLORER} target="_blank" rel="noopener">Open the explorer</a>
        </Links>
      </Evidence>
      <Evidence id="shape" label="the whole of it">
        <h3>What the store holds</h3>
        <Bars query="labels" label="kind" value="n" red="Name" wide />
        <ShapeNote />
        <Cypher query="labels" caption="Asked what the store holds, by kind of node" />
        <Cypher query="relations" caption="Asked how many relations join them" />
        <Source>Kolofon · the store, by kind of node</Source>
      </Evidence>
      <Evidence id="leiden" label="where it stops">
        <h3>A string in a sentence, and nothing on it</h3>
        <Leiden />
        <Cypher query="leiden" caption="Asked what the string leads to" />
        <Note>
          Every other shelfmark in this article reached a record. This one is in another library, and our
          records stop at the string.
        </Note>
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3ALeiden%20Or%202215" target="_blank" rel="noopener">
            The shelfmark in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
