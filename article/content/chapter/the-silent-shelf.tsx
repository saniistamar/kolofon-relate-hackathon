import { useData } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Metric } from "../../src/parts/Metric"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The silent shelf: how many records remember a life before Crawfurd. */

function Custody() {
  const { silent } = useData()
  return (
    <>
      <Metric of={`of ${silent.total} records have a custodial history at all`}>{silent.withHistory}</Metric>
      <div className="dots" role="img" aria-label={`${silent.withHistory} of ${silent.total} records carry a custodial history`}>
        {Array.from({ length: silent.total }, (_, i) => <b key={i} className={i < silent.withHistory ? "hit" : ""} />)}
      </div>
      <div className="query">
        <div className="qhead">How it was counted <b>the field, not the graph</b></div>
        <pre>{`the field custodial_history is not empty,
on the ${silent.total} records whose acquisition reads
“Purchased from John Crawfurd, 1842”`}</pre>
      </div>
    </>
  )
}

export const theSilentShelf: Chapter = {
  title: "The silent shelf",
  kicker: "London · 1842",
  prose: (
    <>
      Of all the records of that purchase, <Ref to="custody">only a few say anything about where a book was</Ref>{" "}
      before Crawfurd had it. For the rest, the shelf begins with him. A catalogue remembers an owner far better
      than a maker.
    </>
  ),
  evidence: (
    <>
      <Evidence id="custody" label="the custody field">
        <h3>How many remember a life before Crawfurd?</h3>
        <Custody />
        <Note>
          A custodial history can be as short as an old shelf number. For the rest, the record's account of the
          book begins with the purchase.
        </Note>
        <Source>British Library catalogue · the custodial history field</Source>
      </Evidence>
    </>
  ),
}
