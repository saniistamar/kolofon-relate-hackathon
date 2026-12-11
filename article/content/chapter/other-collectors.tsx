import { useQuestion } from "../../src/data"
import { Evidence } from "../../src/Evidence"
import { Cypher } from "../../src/parts/Cypher"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The other collectors: who else reached the court at Sumenep. */

function Collectors() {
  const rows = useQuestion("collectors").rows
  const names = [...new Set(rows.map((row) => String(row["name"] ?? "")).filter((name) => name.length > 0))]
  const filled = names.filter((name) => /Crawfurd|Mackenzie|Raffles/.test(name))
  return <Graph query="collectors" from="record" to="name" filled={filled} />
}

export const otherCollectors: Chapter = {
  title: "The other collectors",
  kicker: "Sumenep · 1812–1823",
  prose: (
    <>
      Three of the six came from another collector. Colin Mackenzie was a surveyor in the Company's army,
      collecting in Java in those same years. He received a history of Sumenep from the son of the Panembahan of
      Sumenep, a copy of the <i>Bhāratayuddha</i> dated April 1812, and a page of alphabets from the Pangeran of
      Samanap. <Ref to="collectors">A fourth record reaches Madura by Raffles</Ref>: a vocabulary in three
      languages from Pangeran Suta Adiningrat of Madura.
    </>
  ),
  evidence: (
    <>
      <Evidence id="collectors" label="the other collectors">
        <h3>Two collectors, one court</h3>
        <Collectors />
        <Note>
          Filled ovals are collectors; open ovals are the court's name and its island. The catalogue capitalises
          Mackenzie's collection two ways.
        </Note>
        <Cypher query="collectors" />
        <Source>Kolofon · the records of the British Library</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AMSS%20Jav%2025,Record%3Abritish-library%3AMSS%20Jav%2031,Record%3Abritish-library%3AMSS%20Jav%2061" target="_blank" rel="noopener">
            Mackenzie's three in the explorer
          </a>
        </Links>
      </Evidence>
    </>
  ),
}
