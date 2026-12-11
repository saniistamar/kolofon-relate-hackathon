import { defineConfig, type Plugin } from "vite"
import { readFileSync, existsSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))

/* ------------------------------------------------------------------ */
/* The licence of every font family, carried into the build.          */
/* ------------------------------------------------------------------ */

function fontLicences(): Plugin {
  const families = [
    "@fontsource/instrument-serif",
    "@fontsource/newsreader",
    "@fontsource/geist-sans",
  ]
  const name = "kolofon-font-licences"
  return {
    name,
    apply: "build",
    generateBundle() {
      const parts: string[] = [
        "The typefaces of this page, with their licences.",
        "All three families are pinned to exact versions in package.json",
        "and distributed under the SIL Open Font License, Version 1.1.",
        "",
      ]
      for (const family of families) {
        parts.push(family)
        const dir = join(here, "node_modules", family)
        let body: string | null = null
        for (const file of ["LICENSE", "LICENSE.txt", "OFL.txt", "OFL.md"]) {
          const candidate = join(dir, file)
          if (existsSync(candidate)) {
            body = readFileSync(candidate, "utf8").trim()
            break
          }
        }
        parts.push(body ?? "Licence file not found beside the package; see its entry on the registry.")
        parts.push("")
      }
      this.emitFile({
        type: "asset",
        fileName: "fonts/LICENCES.txt",
        source: parts.join("\n"),
      })
    },
  }
}

export default defineConfig({
  plugins: [fontLicences()],
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
  },
})
