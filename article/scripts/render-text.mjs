/* The text edition: read.html, built from the same chapters the page
   reads. Bundled like the lint, so the components and their comparisons
   are one module. */

import { build } from "esbuild"
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const article = join(here, "..")
const bundle = join(article, "node_modules", ".lint", "text.mjs")
mkdirSync(dirname(bundle), { recursive: true })

await build({
  entryPoints: [join(here, "text-entry.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  jsx: "automatic",
  external: ["react", "react/jsx-runtime"],
  outfile: bundle,
  logLevel: "silent",
})

const { chapters, data, renderText } = await import(pathToFileURL(bundle).href)
const title = "Courts and Collectors"
const html = renderText(chapters, data, title)
writeFileSync(join(article, "dist", "read.html"), html, "utf8")
console.log(`text edition: ${chapters.length} chapters, ${html.length} bytes at dist/read.html`)
