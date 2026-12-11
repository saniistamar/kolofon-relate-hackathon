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
  "British Library": "the archive that keeps the two lontars",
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
        Kolofon is built on <Ref to="datasets">open datasets</Ref>: Manuscript catalogues from the British
        Library and DREAMSEA, scans and transcriptions from Balinese Wikisource, custody from Wikidata.
        Plus a reference gazetteer of Indonesian place names for reference to resolve names of places.
      </p>
      <p>
        Each dataset carries its own <Ref to="credit">licence</Ref>.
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
