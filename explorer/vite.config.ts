import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { defineConfig, type Plugin } from "vite"

const here = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(here, "..")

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

/**
 * The query book rides beside the page too: the forty named queries'
 * baked results. The query worker writes them into queries/results/
 * (`mise run query -- --all`); the build reads them straight from
 * there and emits one JSON asset — there is no second copy to go
 * stale. A build whose query results are missing, short of forty, or
 * carrying a result that is not ok and unlinted refuses loudly.
 */
const QUERIES_ASSET = "kolofon-queries.json"

function readQueryResults(): string {
  const dir = join(repoRoot, "queries", "results")
  if (!existsSync(dir)) {
    throw new Error(
      "explorer: queries/results is missing — the query worker writes the named queries' results there (mise run query -- --all), and the explorer's query book reads them from there",
    )
  }
  const files = readdirSync(dir).filter((f) => f.endsWith(".json")).sort()
  if (files.length !== 40) {
    throw new Error(
      `explorer: queries/results holds ${files.length} results, the book names forty — ` +
        "run the whole book (mise run query -- --all) and rebuild",
    )
  }
  const records: Array<Record<string, unknown>> = []
  const ids = new Set<string>()
  const problems: Array<string> = []
  for (const file of files) {
    let parsed: unknown
    try {
      parsed = JSON.parse(readFileSync(join(dir, file), "utf8"))
    } catch (error) {
      problems.push(`${file}: not JSON (${String(error)})`)
      continue
    }
    const q = (parsed ?? {}) as Record<string, unknown>
    const id = typeof q["id"] === "string" ? q["id"] : ""
    if (id === "") problems.push(`${file}: no id`)
    if (ids.has(id)) problems.push(`${file}: id ${id} appears twice`)
    ids.add(id)
    if (typeof q["act"] !== "number") problems.push(`${file}: no act`)
    if (typeof q["question"] !== "string" || q["question"] === "") problems.push(`${file}: no question`)
    if (typeof q["shape"] !== "string" || q["shape"] === "") problems.push(`${file}: no shape`)
    if (typeof q["statement"] !== "string") problems.push(`${file}: no statement field`)
    if (q["status"] !== "ok") problems.push(`${file}: status is ${String(q["status"])} — the book must be ok to ship`)
    const lint = q["lint"] as { ok?: unknown } | undefined
    if (lint?.ok !== true) problems.push(`${file}: the lint did not hold`)
    if (!Array.isArray(q["columns"]) || (q["columns"] as unknown[]).length === 0) {
      problems.push(`${file}: no columns`)
    }
    if (!Array.isArray(q["rows"])) problems.push(`${file}: no rows`)
    else if ((q["rows"] as unknown[]).length !== q["rowCount"]) {
      problems.push(`${file}: rows ${(q["rows"] as unknown[]).length} against rowCount ${String(q["rowCount"])}`)
    }
    records.push(q)
  }
  if (problems.length > 0) {
    throw new Error(
      "explorer: the query book's results do not hold:\n  " + problems.join("\n  "),
    )
  }
  records.sort((a, b) => (String(a["id"]) < String(b["id"]) ? -1 : String(a["id"]) > String(b["id"]) ? 1 : 0))
  return JSON.stringify(records)
}

function queriesAsset(): Plugin {
  const name = "kolofon-queries-asset"
  return {
    name,
    apply: "build",
    buildStart() {
      let source: string
      try {
        source = readQueryResults()
      } catch (error) {
        this.error(String(error instanceof Error ? error.message : error))
        return
      }
      this.emitFile({ type: "asset", fileName: QUERIES_ASSET, source })
    },
  }
}

/** The same asset on the dev server, so `pnpm --filter explorer dev` works. */
function queriesDevServer(): Plugin {
  const name = "kolofon-queries-dev"
  return {
    name,
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? "").split("?")[0]!
        if (url !== `/${QUERIES_ASSET}`) {
          next()
          return
        }
        try {
          res.writeHead(200, { "content-type": "application/json; charset=utf-8" })
          res.end(readQueryResults())
        } catch (error) {
          res.writeHead(500).end(String(error instanceof Error ? error.message : error))
        }
      })
    },
  }
}

export default defineConfig({
  plugins: [storeAsset(), queriesAsset(), queriesDevServer()],
  base: "./",
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
  },
})
