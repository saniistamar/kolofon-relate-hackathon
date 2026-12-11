import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import { shortName } from "../../src/graph"
import type { Chapter } from "../../src/types"

/* The catalogue confesses: what it says it does not know. */

function ConfessionNote() {
  const count = useQuestion("confessions").rows.length
  return (
    <Note>
      {count} places in the records say what the catalogue does not know, or got wrong. It says so in its own
      words.
    </Note>
  )
}
function Confessions() {
  const rows = useQuestion("confessions").rows
  const seen: Array<string> = []
  for (const row of rows) {
    const words = String(row["as_written"] ?? "")
    if (words.length > 0 && !seen.includes(words)) seen.push(words)
  }
  const items = seen.slice(0, 7).map((words) => {
    const records = [
      ...new Set(
        rows
          .filter((row) => String(row["as_written"]) === words)
          .map((row) => shortName(String(row["record"] ?? ""))),
      ),
    ]
    return [<i>“{words}”</i>, records.join(" · ")] as const
  })
  return <Rows items={items} />
}

export const confessions: Chapter = {
  title: "The catalogue confesses",
  kicker: "London · 1842",
  prose: (
    <>
      And the catalogue is frank about its own gaps. <Ref to="confessions">It writes down what it got
      wrong</Ref>: wrongly identified, upside down, misbound, leaves out of order. An honest record says what it
      does not know. We try to do the same.
    </>
  ),
  evidence: (
    <>
      <Evidence id="confessions" label="the catalogue's own words">
        <h3>The catalogue's own words</h3>
        <Confessions />
        <Cypher query="confessions" caption="Asked what the records say they do not know" />
        <ConfessionNote />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/" target="_blank" rel="noopener">Open the explorer</a>
        </Links>
      </Evidence>
    </>
  ),
}
