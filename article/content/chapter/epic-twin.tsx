import { useRecord } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Card } from "../../src/parts/Card"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Pair } from "../../src/parts/Pair"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The epic's twin: the Rāmāyana on paper, and the shelfmark it points at. */

function Epics() {
  const palm = useRecord("Add MS 12278")
  const paper = useRecord("Add MS 12334")
  const translation = useRecord("Add MS 12321")
  return (
    <>
      <Pair
        label="The epic"
        left={{ ref: "Add MS 12278", title: <i>{palm["title"]}</i>, small: "palm leaves · from canto 19" }}
        right={{ ref: "Add MS 12334, part Z", title: "Rama Kawi, saking Bali", small: `${paper["date_range"]} · no place printed on the record` }}
        rule={["Ball · palm leaf", "Sumenep · paper"]}
        why="From a copy on palm leaves given to J. C. [Crawfurd] by the Rajah of Blilling [Buleleng] on Bali · Cf. Add. 12278"
      />
      <Card
        ref="Add MS 12321"
        title="Jarwanipun Rama saking Bali"
        sub={`the Rāmāyana from Bali, furnished by the Prince of Sumanap [Sumĕnĕp] on Madura · ${translation["date_range"]}`}
        red
      />
    </>
  )
}

export const epicTwin: Chapter = {
  title: "The epic's twin",
  kicker: "Sumenep · 1814",
  prose: (
    <>
      The epic travelled too. In Add MS 12334, on paper of the same year, there is a text called{" "}
      <i>Rama Kawi, saking Bali</i>: Rama in the old language, from Bali. It carries a note that names the lontar
      we started from. <Ref to="twin-epic">So the king gave away two books</Ref>, and each had a paper
      descendant on Madura within the year.
    </>
  ),
  evidence: (
    <>
      <Evidence id="twin-epic" label="the epic, twice">
        <h3>The epic, twice</h3>
        <Epics />
        <Note>
          The notes join the books. They do not join hands: no record says how the palm leaves reached Madura
          inside a year.
        </Note>
        <Source>British Library catalogue · Add MS 12334; Add MS 12321</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012334,Record%3Abritish-library%3AAdd%20MS%2012321" target="_blank" rel="noopener">
            The paper books in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
