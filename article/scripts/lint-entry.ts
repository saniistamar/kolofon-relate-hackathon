/* One bundle for the lint: the chapter list, the rules, and the baked
   data, in one module so that a component and its comparison are the same
   function. Bundled by scripts/lint-article.mjs; never shipped. */

export { chapters } from "../content/index"
export { review } from "../src/rules"
export { default as baked } from "../data/article.json"
