import { notes } from "../content/sources"
import type { ArticleData } from "./types"

/* The footer: the datasets and their licences, the store's digest, the
   notes on what is inside the records and what is outside, and the three
   ways to leave the page. */
export function Sources({ data }: { readonly data: ArticleData }) {
  return (
    <footer id="sources">
      <h2>Sources &amp; notes</h2>
      <div className="cols">
        <div>
          <h3>The records</h3>
          <ul>
            {data.attribution.map((attribution) => (
              <li key={attribution.dataset}>{attribution.dataset} — {attribution.licence}</li>
            ))}
          </ul>
          <p className="digest">Store digest · {data.digest.slice(0, 16)}… · {data.counts.records} records</p>
          <p className="credit">
            Plate: the designer's reconstruction of the lontar; the carving and the
            lettering are illustrative. Music: adamfk,{" "}
            <a href="https://freesound.org/people/adamfk/sounds/83614/" target="_blank" rel="noopener">Xylophone</a>{" "}
            (CC0), looped.
          </p>
        </div>
        {notes}
      </div>
      <div className="end">
        <button onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}>Back to the beginning</button>
        <a href="read.html">Text edition</a>
        <a href="https://kolofon-explorer.pages.dev/" target="_blank" rel="noopener">Open the explorer</a>
      </div>
    </footer>
  )
}
