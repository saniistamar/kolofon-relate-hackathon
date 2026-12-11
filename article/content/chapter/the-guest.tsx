import { Evidence } from "../../src/Evidence"
import { Cite } from "../../src/parts/Cite"
import { Links } from "../../src/parts/Links"
import { Note } from "../../src/parts/Note"
import { Source } from "../../src/parts/Source"
import { Timeline } from "../../src/parts/Timeline"
import type { Chapter } from "../../src/types"

/* The guest: the visitor, from outside the records. */

const CRAWFURD = "https://en.wikipedia.org/wiki/John_Crawfurd"
const INVASION = "https://en.wikipedia.org/wiki/Invasion_of_Java_(1811)"

export const theGuest: Chapter = {
  title: "The guest",
  kicker: "Yogyakarta · 1811–1816",
  prose: (
    <>
      As for the guest: a Scot, a physician by training, who came to Java with the British invasion of 1811
      and stayed as Resident at the court of Yogyakarta.<Cite href={CRAWFURD} mark="W" title="Wikipedia: John Crawfurd" />
      <Cite href={INVASION} mark="W" title="Wikipedia: Invasion of Java (1811)" /> Britain would hold the island
      for five years. In that time Crawfurd was sent on missions to Bali and to Sulawesi, and he did not come
      home empty-handed.
    </>
  ),
  evidence: (
    <>
      <Evidence label="his life">
        <h3>The visitor's life</h3>
        <Timeline>
          <li><b>1783</b><span>born on Islay, Scotland</span></li>
          <li><b>1811</b><span>comes to Java with the British invasion</span></li>
          <li><b>1811–16</b><span>Resident at the court of Yogyakarta</span></li>
          <li><b>1814</b><span>the Raja of Buleleng gives him two books</span></li>
          <li><b>1816</b><span>Java returns to the Dutch; Crawfurd sails home</span></li>
          <li><b>1820</b><span>publishes his <i>History of the Indian Archipelago</i>, with the Raja's portrait</span></li>
          <li><b>1842</b><span>sells his manuscripts to the British Museum</span></li>
          <li><b>1868</b><span>dies in London</span></li>
        </Timeline>
        <Note>
          Outside the records: the standard life of Crawfurd. The catalogue holds only the two sentences and
          the purchase.
        </Note>
        <Source>Wikipedia: John Crawfurd · the British Library's records</Source>
        <Links>
          <a href={CRAWFURD} target="_blank" rel="noopener">The life of Crawfurd</a>
        </Links>
      </Evidence>
    </>
  ),
}
