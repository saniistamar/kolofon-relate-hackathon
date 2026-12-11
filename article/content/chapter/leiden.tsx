import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import { graph } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* Leiden: a shelfmark in a sentence, and nothing on it. */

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

export const leiden: Chapter = {
  title: "Leiden",
  kicker: "Leiden · 1885",
  prose: (
    <>
      The law book has a third witness, and we cannot show it to you.{" "}
      <Ref to="leiden">The catalogue ends its note on the manuscript with a shelfmark in another library</Ref>:
      the text is almost the same as that in Leiden Or 2215. In our records Leiden is a string in a sentence. It
      hangs from the record, and nothing hangs from it.
    </>
  ),
  evidence: (
    <>
      <Evidence id="leiden" label="Leiden">
        <h3>A string in a sentence, and nothing on it</h3>
        <Leiden />
        <Cypher query="leiden" caption="Asked what the string leads to" />
        <Note>
          Every other shelfmark in these chapters reached a record. This one is in another library, and our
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
