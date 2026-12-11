import { existsSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig, type Plugin } from "vite"

const here = dirname(fileURLToPath(import.meta.url))

/**
 * The store rides beside the page as a compressed asset
 * (public/kolofon-store.json.gz, written by `pnpm --filter explorer
 * bake`). A build without it would ship an empty vault, so the build
 * refuses loudly instead.
 */
function storeAsset(): Plugin {
  const name = "kolofon-store-asset"
  return {
    name,
    apply: "build",
    buildStart() {
      const asset = join(here, "public", "kolofon-store.json.gz")
      if (!existsSync(asset)) {
        this.error(
          "explorer: public/kolofon-store.json.gz is missing — " +
            "bake it from the built store first: `pnpm --filter explorer bake`",
        )
      }
    },
  }
}

export default defineConfig({
  plugins: [storeAsset()],
  base: "./",
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
  },
})
