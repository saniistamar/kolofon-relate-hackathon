import type { ReactNode } from "react"

/* The footer's two notes. The first says what is inside the records and
   what is outside them, and marks the outside. The second says what the
   marks mean, so that a reader knows what a line means before trusting one. */

export const notes: ReactNode = (
  <>
    <div>
      <h3>Outside the records</h3>
      <ul>
        <li>Who Crawfurd was, and where Buleleng lies: Wikipedia, marked <span className="wmark">W</span>.</li>
        <li>What a lontar and a colophon are, how a leaf is prepared, what is written on them, and that lontar are still made and still written in Bali: Wikipedia, marked <span className="wmark">W</span>.</li>
        <li>What the law of Manu and the Rāmāyana are: Wikipedia, marked <span className="wmark">W</span>.</li>
        <li>What a dluwang is: Wikipedia, marked <span className="wmark">W</span>.</li>
        <li>What the old Balinese literature is: Wikipedia, marked <span className="wmark">W</span>.</li>
      </ul>
    </div>
    <div>
      <h3>What the marks mean</h3>
      <p>
        The words on the left only set the scene. The evidence sits on the right, a tab apiece and five to a
        chapter at most, and a number in the words points to the tab it means: the citation whose tab is open
        is underlined. Where a piece of evidence is a graph, the question that drew it is printed under it,
        in Cypher, exactly as it was put to the records. A solid line is an archive field; a dotted line is
        an inference. A quotation inside the words is held to the record it names, code point for code point,
        by the build.
      </p>
    </div>
  </>
)
