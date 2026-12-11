import { useQuestion, useRecord } from "../../src/data"
import { count } from "../../src/display"
import { Evidence } from "../../src/Evidence"
import { Cite } from "../../src/parts/Cite"
import { Cypher } from "../../src/parts/Cypher"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Pair } from "../../src/parts/Pair"
import { Pie } from "../../src/parts/Pie"
import { Quoted } from "../../src/parts/Quoted"
import { Ref } from "../../src/parts/Ref"
import { Rows } from "../../src/parts/Rows"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* What a dluwang is, said outside the archive. */
const DLUWANG = "https://id.wikipedia.org/wiki/Daluang"

/* The Sumenep court: where the pair's paperwork leads, the paper twins
   made there in the same year, the notes filed crooked, and the court
   before and after. */

/* The two gift books, and the paper books made from them in the same year:
   the archive's own words under each pair. */
function Twins() {
  const law = useRecord("Add MS 12277")
  const lawPaper = useRecord("Add MS 12336")
  const epic = useRecord("Add MS 12278")
  const paper = useRecord("Add MS 12334")
  return (
    <>
      <Pair
        label="The law book"
        left={{ ref: "Add MS 12277", title: <i>{law["title"]}</i>, small: `palm leaves · Bali · ${law["date_range"]}` }}
        right={{ ref: "Add MS 12336", title: <i>{lawPaper["title"]}</i>, small: `${lawPaper["date_range"]} · Sumenep · paper` }}
        rule={["Palm leaf · Bali", "Sumenep · Paper"]}
        why="A paper copy of Add MS 12277, which is on palm leaf"
      />
      <Pair
        label="The epic"
        left={{ ref: "Add MS 12278", title: <i>{epic["title"]}</i>, small: "palm leaves · from canto 19" }}
        right={{ ref: "Add MS 12334, part Z", title: "Rama Kawi, saking Bali", small: `${paper["date_range"]} · paper · no place printed on the record` }}
        rule={["Bali · palm leaf", "Paper"]}
        why="From a copy on palm leaves given to J. C. [Crawfurd] · Cf. Add. 12278"
      />
    </>
  )
}

/* The court before Crawfurd's books: who else was given what, in the
   archive's own words. */
function Court() {
  const bhāratayuddha = useRecord("MSS Jav 25")
  const chronicle = useRecord("MSS Jav 31")
  const alphabets = useRecord("MSS Jav 61")
  const vocabulary = useRecord("MSS Malay A 3")
  const letter = useRecord("Or 14858")
  return (
    <div className="roomy">
      <Rows items={[
        ["Mackenzie", <>MSS Jav 25 · <i>{bhāratayuddha["title"]}</i> · {bhāratayuddha["custodial_history"]}</>],
        ["Mackenzie", <>MSS Jav 31 · <i>{chronicle["title"]}</i> · {chronicle["custodial_history"]}</>],
        ["Mackenzie", <>MSS Jav 61 · a collection of alphabets · {alphabets["source_of_acquisition"]}</>],
        ["Raffles", <>MSS Malay A 3 · <i>{vocabulary["title"]}</i> · {vocabulary["custodial_history"]}</>],
        ["The Pangeran", <>Or 14858 · <i>{letter["title"]}</i></>],
      ]} />
    </div>
  )
}

/* What DREAMSEA holds from Sumenep now, counted from its own answers. */
function TodayNote() {
  const rows = useQuestion("sumenep").rows
  const scripts = useQuestion("sumenepScript").rows
  const total = rows.reduce((sum, row) => sum + Number(row["manuscripts"] ?? 0), 0)
  const palm = rows.filter((row) => /palm/i.test(String(row["support"] ?? ""))).reduce((sum, row) => sum + Number(row["manuscripts"] ?? 0), 0)
  const dluwang = rows.filter((row) => /dluwang/i.test(String(row["support"] ?? ""))).reduce((sum, row) => sum + Number(row["manuscripts"] ?? 0), 0)
  const inScript = (name: string): number => Number(scripts.find((row) => row["script"] === name)?.["manuscripts"] ?? 0)
  return (
    <Note>
      DREAMSEA locates {count(total)} manuscripts at Sumenep, and{" "}
      {palm === 0 ? "not one of them on palm leaf" : `${count(palm)} of them on palm leaf`}:{" "}
      {count(dluwang)} are on dluwang, a coarse paper of paper-mulberry bark, used in Java in place of palm
      leaf.
      <Cite href={DLUWANG} mark="W" title="Wikipedia: Daluang" />{" "}
      {count(inScript("Pegon"))} are in Pegon, the Arabic script as used for Javanese, and{" "}
      {count(inScript("Arabic"))} in Arabic: prayer, theology and law, on paper. A manuscript in two scripts counts
      under both.
    </Note>
  )
}

export const theSumenepCourt: Chapter = {
  title: "The Sumenep Court",
  kicker: "Sumenep · 1814",
  prose: (
    <>
      <p>
        The law book is annotated with a nod to other records' shelfmarks:{" "}
        <Quoted record="Add MS 12277">Cf. Add. MS 12336, and Add. MS 12321</Quoted>. Following these lands us
        in Sumenep, a court on the island of Madura, in the very same year.
      </p>
      <p>
        Here, the king's palm leaves became paper. A copy of both the Code and the Epic <Ref to="twins">within the same year</Ref>.
      </p>
      <p>
        <Ref to="court">Others had reached Sumenep first</Ref>: Mackenzie received <i>Sajarah Sumĕnĕp</i> (the history of Sumenep) among others.
      </p>
      <p>
        Today, Sumenep <Ref to="today">still keeps manuscripts</Ref>, although not on palm leaf.
      </p>
    </>
  ),
  evidence: (
    <>
      <Evidence id="twins" label="paper twins">
        <h3>Each book, twice</h3>
        <Twins />
        <Source>British Library archive · Add MS 12334, part Z; Add MS 12336</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AAdd%20MS%2012334,Record%3Abritish-library%3AAdd%20MS%2012336" target="_blank" rel="noopener">
            The paper books in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="court" label="the guests">
        <h3>Guests of Sumenep</h3>
        <Court />
        <Source>British Library archive · five records</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Record%3Abritish-library%3AMSS%20Jav%2025,Record%3Abritish-library%3AMSS%20Jav%2031,Record%3Abritish-library%3AMSS%20Jav%2061" target="_blank" rel="noopener">
            Mackenzie's three in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence id="today" label="Sumenep now">
        <h3>What Sumenep keeps now</h3>
        <p className="subhead">Written on</p>
        <Pie
          query="sumenep"
          label="support"
          value="manuscripts"
          red="Dluwang"
          aria="What the manuscripts at Sumenep are written on, by how many are written on each"
        />
        <p className="subhead">Script</p>
        <Pie
          query="sumenepScript"
          label="script"
          value="manuscripts"
          red="Pegon"
          aria="The scripts the manuscripts at Sumenep are written in, by how many are in each"
        />
        <TodayNote />
        <Cypher query="sumenep" caption="Asked what they are written on" />
        <Cypher query="sumenepScript" caption="Asked what script they are in" />
        <Source>DREAMSEA · the manuscripts it locates at Sumenep</Source>
        <Links>
          <a href="https://en.wikipedia.org/wiki/Pegon_script" target="_blank" rel="noopener">Pegon script, on Wikipedia</a>
        </Links>
      </Evidence>
    </>
  ),
}
