import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Bars } from "../../src/parts/Bars"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Metric } from "../../src/parts/Metric"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* Three collectors: how much of the shelf is three men. */

function Both() {
  const together = useQuestion("both").rows.length
  return <Metric of="records name Crawfurd and Mackenzie together">{together}</Metric>
}

export const threeCollectors: Chapter = {
  title: "Three collectors",
  kicker: "London · 1811–1842",
  prose: (
    <>
      Three collectors, then: Crawfurd, Mackenzie, Raffles. All in Java while the British held it.{" "}
      <Ref to="three">No record names Crawfurd and Mackenzie together</Ref>. Yet set their records side by side
      and they lean on the same houses: the court at Sumenep that furnished Crawfurd's paper copies had already
      sent Mackenzie its chronicle and its alphabet.
    </>
  ),
  evidence: (
    <>
      <Evidence id="three" label="three collectors">
        <h3>Records that name each collector</h3>
        <Bars query="three" label="collector" value="records" />
        <Both />
        <Cypher query="both" caption="Asked for a record that names both" />
        <Note>
          The count is by the names the records were read to hold, not by a search of their text. A resemblance,
          again, is not a record.
        </Note>
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3AJohn%20Crawfurd,Name%3AT.S.%20Raffles" target="_blank" rel="noopener">
            The three in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
