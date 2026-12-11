import type { ReactNode } from "react"

/* The footer's two notes. The first says what is inside the records and
   what is outside them, and marks the outside. The second says what the
   thread is, so that a reader knows what a line means before trusting one. */

export const notes: ReactNode = (
  <>
    <div>
      <h3>Outside the records</h3>
      <ul>
        <li>Who Crawfurd was, and where Buleleng lies: Wikipedia, marked <span className="wmark">W</span>.</li>
        <li>What a lontar and a colophon are, how a leaf is prepared, and that lontar are still made and still written in Bali: Wikipedia, marked <span className="wmark">W</span>.</li>
        <li>The portrait of the Raja: an engraving by W. H. Lizars after Capt. Delafosse, in Crawfurd's <i>History of the Indian Archipelago</i>, vol. 3 (1820). Public domain. Marked <span className="wmark">C</span>.</li>
      </ul>
    </div>
    <div>
      <h3>What the thread is</h3>
      <p>
        The words on the left only set the scene. The evidence sits on the right, a tab apiece and five to a
        chapter at most, and a red thread joins the words to the tab they refer to. Where a piece of evidence
        is a graph, the question that drew it is printed under it, in Cypher, exactly as it was put to the
        records. A solid line is a catalogue field; a dotted line is an inference. A quotation inside the
        words is held to the record it names, code point for code point, by the build.
      </p>
    </div>
  </>
)
