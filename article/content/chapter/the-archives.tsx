import type { ReactNode } from "react"
import { useData, useQuestion } from "../../src/data"
import { count, DATASET_NAMES } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Bars } from "../../src/parts/Bars"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The archives: the five datasets this page stands on, what each gave,
   what was left out of them on purpose, and the credit each is due. */

const HOME: Readonly<Record<string, string>> = {
  "British Library": "https://www.bl.uk/",
  DREAMSEA: "https://hmmlcloud.org/dreamsea/",
  "Balinese Wikisource": "https://ban.wikisource.org/",
  Wikidata: "https://www.wikidata.org/",
  "KB gazetteer": "https://zenodo.org/records/4980170",
}

/* What each dataset is, in a line, for a reader who never opened it. */
const WHAT: Readonly<Record<string, string>> = {
  "British Library": "the catalogue of the collection that keeps the two lontars",
  DREAMSEA: "a digitisation programme for the manuscripts of Southeast Asia",
  "Balinese Wikisource": "a volunteer library of transcribed Balinese lontar",
  Wikidata: "the open knowledge base, read here for who keeps a manuscript",
  "KB gazetteer": "the place names of Indonesia, from the National Library of the Netherlands",
}

/* What each dataset gave beyond its records, from the bake's own answer. */
function Gave() {
  const rows = useQuestion("archive").rows
  const by = new Map<string, string[]>()
  for (const row of rows) {
    const dataset = String(row["dataset"] ?? "")
    by.set(dataset, [...(by.get(dataset) ?? []), `${String(row["gave"] ?? "")} ${count(Number(row["n"] ?? 0))}`])
  }
  return (
    <Rows items={[...by].map(([dataset, lines]): readonly [ReactNode, ReactNode] => [dataset, lines.join(" · ")])} />
  )
}

/* The rows the hand-off emptied before the tables were published: the
   manifest counts them, and the page prints the count where a name was. */
function LeftOut() {
  const { leftout } = useData()
  const rows = (table: string, column: string): string => {
    const hit = leftout.find((one) => one.table === table && one.column === column)
    return hit === undefined ? "" : count(hit.rows)
  }
  return (
    <Rows items={[
      ["The names of private collectors", <>{rows("dreamsea_listing", "collection")} rows of DREAMSEA's collection columns</>],
      ["The names of proofreaders", <>{rows("wikisource_leaf", "proofread_user")} Wikisource leaves</>],
      ["Links to images", <>{rows("dreamsea_detail", "iiif_manifest")} DREAMSEA manuscripts, {rows("wikisource_index", "param_image")} Wikisource pages, {rows("wikidata_palmleaf", "wd_P18")} Wikidata items</>],
      ["The gazetteer's persons", "not exported at all"],
    ]} />
  )
}

function Credit() {
  const { attribution } = useData()
  return (
    <Rows items={attribution.map((one): readonly [ReactNode, ReactNode] => [
      one.dataset,
      <>{one.licence} · {WHAT[one.dataset] ?? ""}</>,
    ])} />
  )
}

export const theArchives: Chapter = {
  title: "The Archives",
  kicker: "Five datasets · how this was made",
  prose: (
    <>
      <p>
        Everything on this page was read from five open datasets, brought into one store. The British
        Library's catalogue, whose sentences the story begins in. DREAMSEA, thousands of manuscripts from
        Southeast Asia with their endings. The Balinese Wikisource, scans and the people transcribing them.
        Wikidata, which knows who keeps what. And a gazetteer of Indonesian place names, so that a spelling
        can become a place. <Ref to="datasets">Five shelves, one store</Ref>.
      </p>
      <p>
        Nothing was joined by hand, and every spelling stayed as it was printed.{" "}
        <Ref to="leftout">Some things were left out on purpose</Ref>: the names of private collectors, the
        names of proofreaders, every image.
      </p>
      <p>
        <Ref to="credit">The work is theirs</Ref>, and each dataset keeps its own licence.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="datasets" label="five shelves">
        <h3>Five datasets, one store</h3>
        <Bars query="world" label="dataset" value="records" names={DATASET_NAMES} wide />
        <Gave />
        <Note>
          A record is one entry of one dataset. Two datasets that describe the same manuscript give two
          records, and nothing is merged.
        </Note>
        <Cypher query="world" caption="Asked what the store holds, by dataset" />
        <Cypher query="archive" caption="Asked what each dataset gave beyond its records" />
        <Source>Kolofon · the store, by dataset</Source>
      </Evidence>
      <Evidence id="leftout" label="what was left out">
        <h3>What the tables do not hold</h3>
        <LeftOut />
        <Note>
          A living person who is not part of the manuscripts' story is not named here: the page counts
          today's copyists and proofreaders, and does not list them. No DREAMSEA image is shown.
        </Note>
        <Source>data/normalized/MANIFEST.json · the gates the hand-off applied before publication</Source>
      </Evidence>
      <Evidence id="credit" label="credit and licences">
        <h3>Credit, where it is due</h3>
        <Credit />
        <Note>
          DREAMSEA's material is used here without charge and with credit. Its licence does not allow
          commercial use, and its images are never shown on this page.
        </Note>
        <Links>
          {Object.entries(HOME).map(([dataset, href]) => (
            <a key={dataset} href={href} target="_blank" rel="noopener">{dataset}</a>
          ))}
        </Links>
      </Evidence>
    </>
  ),
}
