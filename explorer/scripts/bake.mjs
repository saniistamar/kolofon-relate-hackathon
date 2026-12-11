/**
 * The bake: read the built store, write the compressed asset the page
 * rides on. The rows come from the store (the relate binary, pinned
 * 1.6.0, statements on stdin — the same discipline
 * src/platform/relate.ts keeps); the declared model comes from
 * ontology.yaml. The asset is the payload the explorer fetches at
 * boot: meta with the digest and the model, then the nodes and the
 * relations, sorted, deterministic — two bakes, one file.
 *
 * The digest is the `kolofon digest` recipe: sha256 over each
 * statement's sorted engine lines, each with a trailing newline.
 *
 * Run after the root package is compiled (the model parser is imported
 * from dist/):   pnpm run build && pnpm --filter explorer bake
 */
import { spawn } from "node:child_process"
import { createHash } from "node:crypto"
import { mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { gzipSync } from "node:zlib"
import { dirname, join } from "node:path"
import { pathToFileURL } from "node:url"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, "..", "..")

/* --- the store's own statements, verbatim from src/diorama/payload.ts --- */

/** Keep these verbatim with the digest command's two statements. */
const NODE_ROWS =
  "MATCH (n) RETURN labels(n)[0] AS l, n.name AS name, properties(n) AS p"
const REL_ROWS =
  "MATCH (a)-[r]->(b) RETURN labels(a)[0] AS al, a.name AS an, type(r) AS t, " +
  "labels(b)[0] AS bl, b.name AS bn, properties(r) AS p"

const SEED = { label: "Record", name: "british-library:Add MS 12277" }

/* --- the binary, the house way ------------------------------------------- */

function fail(message) {
  console.error("bake: " + message)
  process.exit(1)
}

function runRelate(args, stdinText) {
  return new Promise((resolve) => {
    const child = spawn("relate", args, { stdio: ["pipe", "pipe", "pipe"] })
    // Buffers, decoded once: a multibyte character split across
    // stdout chunks must not be mangled by a per-chunk decode.
    const out = []
    const err = []
    child.stdout.on("data", (chunk) => out.push(chunk))
    child.stderr.on("data", (chunk) => err.push(chunk))
    child.on("error", (e) => fail(`the relate binary did not run (${e}); run the bake under mise so the pinned binary is on PATH`))
    child.on("close", (code) =>
      resolve({
        code,
        stdout: Buffer.concat(out).toString("utf8"),
        stderr: Buffer.concat(err).toString("utf8"),
      }),
    )
    if (stdinText !== undefined) {
      // Windows quoting is a trap: the statement rides on stdin.
      child.stdin.write(stdinText)
      child.stdin.write("\n")
    }
    child.stdin.end()
  })
}

/* --- the rows -------------------------------------------------------------- */

const cmpStr = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

async function storeLines(statement, what) {
  const args = [
    "query",
    "--database",
    join(root, "kolofon.rl"),
    "--read-only",
    "--mode",
    "jsonl",
    "--max-rows",
    "0",
    "--timeout",
    "10m",
  ]
  const r = await runRelate(args, statement)
  if (r.code !== 0) fail(`${what}: relate exit ${r.code}: ${r.stderr.slice(0, 400)}`)
  const lines = []
  for (const line of r.stdout.split("\n")) {
    if (line.trim().length === 0) continue
    const parsed = JSON.parse(line)
    if ("rowCap" in parsed || "error" in parsed) {
      fail(`${what}: the engine answered short or failed: ${line.slice(0, 200)}`)
    }
    lines.push(line.trim())
  }
  return lines
}

const strAt = (row, key) => {
  const v = row[key]
  return typeof v === "string" ? v : v === undefined || v === null ? "" : String(v)
}

/** A property value as the page holds it: flat primitives pass. */
const propValue = (v) => {
  if (v === null || typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
    return v
  }
  return JSON.stringify(v)
}

const propsOf = (v) => {
  const out = {}
  if (v === null || typeof v !== "object" || Array.isArray(v)) return out
  for (const key of Object.keys(v)) out[key] = propValue(v[key] ?? null)
  return out
}

/* --- the declared model, out of ontology.yaml ------------------------------- */

async function modelOf() {
  const { parseOntology, labelById } = await import(
    pathToFileURL(join(root, "dist", "domain", "ontology.js")).href
  )
  const file = join(root, "ontology.yaml")
  const { parsed, failures } = parseOntology(readFileSync(file, "utf8"))
  if (parsed === undefined) fail(`ontology.yaml: ${failures.join("; ")}`)
  const doc = parsed.doc
  const idToLabel = labelById(doc)
  const labels = Object.values(doc.nodes)
    .map((node) => ({ label: node.label, description: node.description }))
    .sort((a, b) => cmpStr(a.label, b.label))
  const relations = Object.values(doc.relationships)
    .map((rel) => ({
      type: rel.type,
      from: idToLabel[rel.from] ?? rel.from,
      to: idToLabel[rel.to] ?? rel.to,
      description: rel.description,
    }))
    .sort((a, b) => cmpStr(a.type, b.type))
  return { labels, relations }
}

/* --- the bake ----------------------------------------------------------------- */

const version = await runRelate(["--version"])
const firstVersionLine = version.stdout.split("\n").find((l) => l.trim().length > 0)?.trim() ?? ""
if (firstVersionLine !== "Relate v1.6.0") {
  fail(`relate is ${firstVersionLine || "missing"}; this bake is pinned to Relate v1.6.0 — refusing to run`)
}

console.log("bake: reading the store's rows…")
const nodeLines = (await storeLines(NODE_ROWS, "the store's node rows")).sort(cmpStr)
const relLines = (await storeLines(REL_ROWS, "the store's relation rows")).sort(cmpStr)

// The digest, the same recipe the `kolofon digest` command runs.
const h = createHash("sha256")
for (const lines of [nodeLines, relLines]) {
  for (const line of lines) {
    h.update(line, "utf8")
    h.update("\n", "utf8")
  }
}
const digest = h.digest("hex")

console.log("bake: building the payload…")
const nodeRows = []
const labelCounts = new Map()
let seedSeen = false
for (const line of nodeLines) {
  const row = JSON.parse(line)
  const label = strAt(row, "l")
  const name = strAt(row, "name")
  labelCounts.set(label, (labelCounts.get(label) ?? 0) + 1)
  if (label === SEED.label && name === SEED.name) seedSeen = true
  nodeRows.push(JSON.stringify({ label, name, props: propsOf(row["p"] ?? null) }))
}
const relRows = []
const typeCounts = new Map()
for (const line of relLines) {
  const row = JSON.parse(line)
  const type = strAt(row, "t")
  typeCounts.set(type, (typeCounts.get(type) ?? 0) + 1)
  relRows.push(
    JSON.stringify({
      type,
      fromLabel: strAt(row, "al"),
      from: strAt(row, "an"),
      toLabel: strAt(row, "bl"),
      to: strAt(row, "bn"),
      props: propsOf(row["p"] ?? null),
    }),
  )
}

// The masthead must equal the counts of the store: the bake checks its
// own rows against the store manifest before it writes a byte.
const manifest = JSON.parse(readFileSync(join(root, "data", "store-manifest.json"), "utf8"))
const problems = []
for (const [label, count] of Object.entries(manifest.nodes)) {
  if ((labelCounts.get(label) ?? 0) !== count) problems.push(`label ${label}: bake ${labelCounts.get(label) ?? 0}, manifest ${count}`)
}
for (const [type, count] of Object.entries(manifest.edges)) {
  if ((typeCounts.get(type) ?? 0) !== count) problems.push(`type ${type}: bake ${typeCounts.get(type) ?? 0}, manifest ${count}`)
}
for (const [label, count] of labelCounts) {
  if (!(label in manifest.nodes)) problems.push(`label ${label}: bake ${count}, manifest declares none`)
}
for (const [type, count] of typeCounts) {
  if (!(type in manifest.edges)) problems.push(`type ${type}: bake ${count}, manifest declares none`)
}
const nodesTotal = Object.values(manifest.nodes).reduce((a, b) => a + b, 0)
const relsTotal = Object.values(manifest.edges).reduce((a, b) => a + b, 0)
if (nodeRows.length !== nodesTotal) problems.push(`nodes: bake ${nodeRows.length}, manifest ${nodesTotal}`)
if (relRows.length !== relsTotal) problems.push(`relations: bake ${relRows.length}, manifest ${relsTotal}`)
if (!seedSeen) problems.push(`the seed ${SEED.label} ${SEED.name} is not in the store`)
if (problems.length > 0) fail(`the store disagrees with its manifest:\n  ` + problems.join("\n  "))

console.log("bake: writing the asset…")
const model = await modelOf()
const meta = JSON.stringify({
  name: "Kolofon",
  digest,
  rows: nodeRows.length + relRows.length,
  nodes: nodeRows.length,
  relations: relRows.length,
  model,
  seed: SEED,
})
const json = `{"meta":${meta},"nodes":[${nodeRows.join(",")}],"relations":[${relRows.join(",")}]}`
const asset = gzipSync(Buffer.from(json, "utf8"), { level: 9 })
const outPath = join(root, "explorer", "public", "kolofon-store.json.gz")
mkdirSync(dirname(outPath), { recursive: true })
writeFileSync(outPath, asset)

const mb = (n) => (n / 1048576).toFixed(2)
console.log(
  `bake: wrote explorer/public/kolofon-store.json.gz\n` +
    `  ${nodeRows.length} nodes, ${relRows.length} relations, ${nodeRows.length + relRows.length} rows\n` +
    `  digest ${digest}\n` +
    `  asset ${mb(asset.length)} MB gz\n` +
    `  seed ${SEED.label} ${SEED.name}`,
)
