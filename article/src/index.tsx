/* The article's entry: the fonts, the stylesheet, the baked data, the
   chapter list, and the page. Nothing else. */

import "@fontsource/instrument-serif/400.css"
import "@fontsource/instrument-serif/400-italic.css"
import "@fontsource/newsreader/400.css"
import "@fontsource/newsreader/400-italic.css"
import "@fontsource/newsreader/latin-ext-400.css"
import "@fontsource/newsreader/latin-ext-400-italic.css"
import "@fontsource/geist-sans/400.css"
import "@fontsource/geist-sans/500.css"
import "@fontsource/geist-sans/600.css"
import "./style.css"

import { createRoot } from "react-dom/client"
import { chapters } from "../content/index"
import data from "../data/article.json"
import { Article } from "./Article"
import type { ArticleData } from "./types"

const host = document.getElementById("root")
if (host === null) throw new Error("the page has no root")

createRoot(host).render(<Article chapters={chapters} data={data as unknown as ArticleData} />)
