import { useRecord } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Pair } from "../../src/parts/Pair"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The sibling court: the law book copied at Sumenep in the same year. */

function Twins() {
  const palm = useRecord("Add MS 12277")
  const paper = useRecord("Add MS 12336")
  return (
    <Pair
      label="The law book"
      left={{ ref: "Add MS 12277", title: <i>{palm["title"]}</i>, small: "palm leaves · Balinese script" }}
      right={{ ref: "Add MS 12336", title: <i>{paper["title"]}</i>, small: "paper · Javanese script · dated at Sumenep" }}
      rule={["Palm leaf · Bali · 1814", "1814 · Sumenep · Paper"]}
      why="A paper copy of Add MS 12277, which is on palm leaf"
    />
  )
}

export const siblingCourt: Chapter = {
  title: "The sibling court",
  kicker: "Sumenep · 1814",
  prose: (
    <>
      The king's gift was not the only thing that happened to these texts. In the very same year the law book was
      copied at Sumenep, a kingdom on the island of Madura.{" "}
      <Ref to="twin">Add MS 12336 is the Kutāra Mānawa on European paper</Ref>: forty-six leaves, in Javanese
      script instead of Balinese, dated at Sumenep in the Javanese year 1742, which is 1814. The catalogue says
      what it is, citing Jonker: a paper copy of Add MS 12277, which is on palm leaf.
    </>
  ),
  evidence: (
    <>
      <Evidence id="twin" label="the law book, twice">
        <h3>The law book, twice</h3>
        <Twins />
        <Note>
          The catalogue says what it is, citing Jonker, 1885. It gives no account of how the text reached Madura.
        </Note>
        <Source>British Library catalogue · Add MS 12336, citing Jonker (1885: 33)</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012277,Record%3Abritish-library%3AAdd%20MS%2012336" target="_blank" rel="noopener">
            Open both in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
