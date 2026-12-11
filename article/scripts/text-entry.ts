/* One bundle for the text edition: the chapters, the baked data and the
   renderer, in one module. Built by scripts/render-text.mjs; never shipped
   to the browser. */

export { chapters } from "../content/index"
export { default as data } from "../data/article.json"
export { renderText } from "../src/text"
