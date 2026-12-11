import { Evidence } from "../../src/Evidence"
import { Cite } from "../../src/parts/Cite"
import { Cypher } from "../../src/parts/Cypher"
import { Figure } from "../../src/parts/Figure"
import { Graph } from "../../src/parts/Graph"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Quoted } from "../../src/parts/Quoted"
import { Ref } from "../../src/parts/Ref"
import { Source } from "../../src/parts/Source"
import type { Chapter } from "../../src/types"

/* The giver: a title, three spellings, and a face from outside the records. */

const COMMONS = "https://commons.wikimedia.org/wiki/File:Raja_of_Bliling.jpg"

export const theGiver: Chapter = {
  title: "The giver",
  kicker: "Buleleng · 1814",
  prose: (
    <>
      The giver has no name. The catalogue writes his title,{" "}
      <Quoted record="Add MS 12277">the Raja of Buleleng</Quoted>, and{" "}
      <Ref to="kingdom">spells his kingdom three ways</Ref> while it is at it: Blilling, Boleleng, Buleleng.
      Crawfurd's own book gives him a face instead. An engraving of the Raja of Bliling appeared in his{" "}
      <i>History of the Indian Archipelago</i> in 1820, after a drawing by Captain Delafosse. A face, and
      still no name.<Cite href={COMMONS} mark="C" title="Wikimedia Commons: the engraving" />
    </>
  ),
  evidence: (
    <>
      <Evidence id="kingdom" label="the kingdom, three ways">
        <h3>A kingdom under three spellings</h3>
        <Graph query="kingdom" from="records" to="spelling" count="n" legend />
        <Note>
          Four records, between them, spell the kingdom three ways. No line says the spellings are one place;
          that they are is what a reader supplies.
        </Note>
        <Cypher query="kingdom" />
        <Source>British Library catalogue · four records</Source>
        <Links>
          <a href="https://kolofon-explorer.pages.dev/#sel=Name%3ARaja%20of%20Buleleng" target="_blank" rel="noopener">
            The king in the explorer
          </a>
        </Links>
      </Evidence>
      <Evidence label="the engraving">
        <h3>The face the records do not carry</h3>
        <Figure file="raja-of-bliling" alt="Engraving of the Raja of Bliling, seated, with two attendants">
          <b>The Raja of Bliling.</b> Engraving by W. H. Lizars after a drawing by Capt. Delafosse, in John
          Crawfurd, <i>History of the Indian Archipelago</i>, vol. 3 (1820). Public domain.
        </Figure>
        <Note>The engraving gives him a face, not a name. It is not from the Library's record.</Note>
        <Source>Wikimedia Commons · public domain</Source>
        <Links>
          <a href={COMMONS} target="_blank" rel="noopener">The engraving on Commons</a>
        </Links>
      </Evidence>
    </>
  ),
}
