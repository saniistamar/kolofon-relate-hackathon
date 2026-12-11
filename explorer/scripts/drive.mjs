/* The gate's driver: playwright-core on the installed Edge, headless,
   no browser download (kolofon/004 D15). Serves explorer/dist
   statically, opens the page, waits for the boot, and drives the five
   powers, recording what each returned. The masthead must equal the
   counts of the store (data/store-manifest.json); any console error
   fails the run. */

import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { statSync } from "node:fs"
import { join, dirname, extname } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright-core"

const here = dirname(fileURLToPath(import.meta.url))
const root = join(here, "..")
const repoRoot = join(here, "..", "..")
const dist = join(root, "dist")
const manifest = JSON.parse(await readFile(join(repoRoot, "data", "store-manifest.json"), "utf8"))

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".gz": "application/gzip",
  ".wasm": "application/wasm",
  ".ico": "image/x-icon",
  ".map": "application/json",
}

function serve(req, res) {
  const url = new URL(req.url ?? "/", "http://127.0.0.1")
  let path = join(dist, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname))
  try {
    const s = statSync(path)
    if (s.isDirectory()) path = join(path, "index.html")
  } catch {
    res.writeHead(404).end("not found")
    return
  }
  readFile(path)
    .then((body) => {
      res.writeHead(200, { "content-type": mime[extname(path)] ?? "application/octet-stream" })
      res.end(body)
    })
    .catch(() => res.writeHead(404).end("not found"))
}

const server = createServer(serve)
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve))
const port = server.address().port
const base = `http://127.0.0.1:${port}`

const errors = []
const record = (line) => console.log(line)

const browser = await chromium.launch({ channel: "msedge", headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
page.on("console", (msg) => {
  if (msg.type() === "error") {
    const where = msg.location().url
    errors.push(`console: ${msg.text()}${where ? ` — at ${where}` : ""}`)
  }
})
page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`))
page.on("requestfailed", (req) => errors.push(`requestfailed: ${req.url()} — ${req.failure()?.errorText}`))
page.on("response", (res) => {
  if (res.status() >= 400) errors.push(`http ${res.status}: ${res.url()}`)
})

await page.goto(base + "/", { waitUntil: "domcontentloaded" })

/* --- the boot: 595,917 rows into the engine, wait it out ------------ */

await page.waitForFunction(
  () => {
    const boot = document.getElementById("boot")
    const line = document.getElementById("masthead-line")
    return boot !== null && boot.hidden === true && line !== null && (line.textContent ?? "").trim() !== "—"
  },
  undefined,
  { timeout: 300_000, polling: 500 },
)
const masthead = (await page.textContent("#masthead-line")).trim()
record(`boot: ${masthead}`)

/* --- the masthead equals the counts of the store -------------------- */

const mastheadFailures = []
const m = /^([\d,]+) nodes, ([\d,]+) relations, ([\d,]+) rows — digest ([0-9a-f]+)…$/.exec(masthead)
if (m === null) {
  mastheadFailures.push(`masthead does not parse: ${masthead}`)
} else {
  const nodesTotal = Object.values(manifest.nodes).reduce((a, b) => a + b, 0)
  const relsTotal = Object.values(manifest.edges).reduce((a, b) => a + b, 0)
  const rowsTotal = nodesTotal + relsTotal
  if (m[1].replaceAll(",", "") !== String(nodesTotal)) {
    mastheadFailures.push(`nodes: page ${m[1]}, store ${nodesTotal}`)
  }
  if (m[2].replaceAll(",", "") !== String(relsTotal)) {
    mastheadFailures.push(`relations: page ${m[2]}, store ${relsTotal}`)
  }
  if (m[3].replaceAll(",", "") !== String(rowsTotal)) {
    mastheadFailures.push(`rows: page ${m[3]}, store ${rowsTotal}`)
  }
  // The engine's own counts, surfaced on the chips' titles.
  const chips = await page.$$eval(".chip", (els) =>
    els.map((el) => ({
      kind: el.dataset["kind"] ?? "",
      value: el.dataset["value"] ?? "",
      title: el.getAttribute("title") ?? "",
    })),
  )
  const declared = new Set()
  for (const chip of chips) {
    const total = /of ([\d,]+) in the store/.exec(chip.title)?.[1]
    if (total === undefined) {
      mastheadFailures.push(`chip ${chip.kind}/${chip.value}: no total in its title (${chip.title})`)
      continue
    }
    declared.add(`${chip.kind}/${chip.value}`)
    if (chip.kind === "labels" && !(chip.value in manifest.nodes)) {
      mastheadFailures.push(`chip label ${chip.value}: the manifest declares none`)
    } else if (chip.kind === "labels" && total.replaceAll(",", "") !== String(manifest.nodes[chip.value])) {
      mastheadFailures.push(`chip label ${chip.value}: page ${total}, store ${manifest.nodes[chip.value]}`)
    } else if (chip.kind === "types" && !(chip.value in manifest.edges)) {
      mastheadFailures.push(`chip type ${chip.value}: the manifest declares none`)
    } else if (chip.kind === "types" && total.replaceAll(",", "") !== String(manifest.edges[chip.value])) {
      mastheadFailures.push(`chip type ${chip.value}: page ${total}, store ${manifest.edges[chip.value]}`)
    }
  }
  for (const label of Object.keys(manifest.nodes)) {
    if (!declared.has(`labels/${label}`)) mastheadFailures.push(`label ${label}: no chip`)
  }
  for (const type of Object.keys(manifest.edges)) {
    if (!declared.has(`types/${type}`)) mastheadFailures.push(`type ${type}: no chip`)
  }
}
if (mastheadFailures.length > 0) {
  for (const f of mastheadFailures) console.error("masthead: " + f)
  errors.push(...mastheadFailures)
} else {
  record(
    `masthead: equals the store — ` +
      `${Object.values(manifest.nodes).reduce((a, b) => a + b, 0)} nodes, ` +
      `${Object.values(manifest.edges).reduce((a, b) => a + b, 0)} relations, ` +
      `every label and type chip total matches data/store-manifest.json`,
  )
}

/* --- power 1: search any node, with its degree ---------------------- */

await page.fill("#search", "crawfurd")
await page.waitForSelector("#search-results .search-result", { timeout: 20_000 })
const first = page.locator("#search-results .search-result").first()
const kind = (await first.locator(".result-kind").textContent())?.trim() ?? ""
const name = (await first.locator(".result-name").textContent())?.trim() ?? ""
const deg = (await first.locator(".result-deg").textContent())?.trim() ?? ""
record(`power 1 search "crawfurd": first of ${await page.locator("#search-results .search-result").count()} results — ${kind}: ${name} · ${deg}`)

/* --- power 2: grow one hop from a selection ------------------------- */

const hudBefore = (await page.textContent("#hud-line")).trim()
await first.click()
await page.waitForTimeout(600)
const hudAfterPick = (await page.textContent("#hud-line")).trim()
const railCount = await page.locator("#selection-list .sel-item").count()
// Take the boot's seed off the rail, so the desk is exactly the
// picked node's one hop.
await page.locator('#selection-list .sel-item[aria-label*="Add MS 12277"]').click()
await page.waitForTimeout(600)
const hudAfterDeselect = (await page.textContent("#hud-line")).trim()
record(`power 2 grow: before the pick — ${hudBefore}; with ${name} picked — ${hudAfterPick} (${railCount} selected); seed off the rail — ${hudAfterDeselect}`)

/* --- power 3: evidence on every relation ---------------------------- */

// A dreamsea record whose colophon field carries mentions: the store
// holds its colophon text, so the page can draw the mark.
await page.fill("#search", "dreamsea:3000")
await page.waitForSelector("#search-results .search-result", { timeout: 20_000 })
await page.locator("#search-results .search-result").first().click()
await page.waitForTimeout(400)
const colophonRow = page
  .locator("#card-body details.rel")
  .filter({ hasText: "the read: " })
  .filter({ hasText: "field colophon" })
  .first()
await colophonRow.waitFor({ state: "visible", timeout: 10_000 })
const colophonHandle = await colophonRow.elementHandle()
await colophonHandle?.evaluate((el) => ((el).open = true))
const colophonBody = (await colophonRow.locator(".rel-body").innerText()).replace(/\s+/g, " ").trim()
const marked = await colophonRow.locator(".rel-body .span").count()
record(`power 3 evidence (colophon mention): body — ${truncated(colophonBody, 240)}`)
record(`power 3 evidence (colophon mention): the span is drawn — ${marked > 0 ? "yes" : "no"}`)

// The seed's scope_and_content mentions: the store carries no field
// text there, so the page says the read located no span.
await page.fill("#search", "Add MS 12277")
await page.waitForSelector("#search-results .search-result", { timeout: 20_000 })
await page.locator("#search-results .search-result").first().click()
await page.waitForTimeout(400)
const scopeRow = page
  .locator("#card-body details.rel")
  .filter({ hasText: "the read: " })
  .filter({ hasText: "field scope_and_content" })
  .first()
await scopeRow.waitFor({ state: "visible", timeout: 10_000 })
const scopeHandle = await scopeRow.elementHandle()
await scopeHandle?.evaluate((el) => ((el).open = true))
const scopeBody = (await scopeRow.locator(".rel-body").innerText()).replace(/\s+/g, " ").trim()
record(`power 3 evidence (scope_and_content mention): body — ${truncated(scopeBody, 220)}`)

/* --- power 4: the lens by label, and the counts move with it -------- */

const nameChip = page.locator('.chip[data-kind="labels"][data-value="Name"]')
const nameChipTitle = await nameChip.getAttribute("title")
const hudBeforeLens = (await page.textContent("#hud-line")).trim()
await nameChip.click()
await page.waitForTimeout(500)
const hudAfterLens = (await page.textContent("#hud-line")).trim()
const chipTitleAfter = await nameChip.getAttribute("title")
await nameChip.click()
await page.waitForTimeout(300)
record(`power 4 lens: Name chip — ${nameChipTitle}; desk with Name off — ${hudAfterLens} (was ${hudBeforeLens}); chip then — ${chipTitleAfter}`)

/* --- power 5: the path between two nodes ---------------------------- */

await page.fill("#path-a", "Add MS 12277")
await page.waitForSelector("#path-a-results .search-result", { timeout: 20_000 })
await page.locator("#path-a-results .search-result").first().click()
await page.fill("#path-b", "Add MS 12334")
await page.waitForSelector("#path-b-results .search-result", { timeout: 20_000 })
await page.locator("#path-b-results .search-result").first().click()
await page.click("#path-run")
await page.waitForSelector("#path-result:not([hidden]) .path-chain", { timeout: 20_000 })
const chain = (await page.textContent("#path-result .path-chain")).replace(/\s+/g, " ").trim()
const hopLines = await page.locator("#path-result .path-hops li").count()
record(`power 5 path: ${chain}; ${hopLines} hops spelled out with their properties`)

await browser.close()
server.close()

function truncated(text, len) {
  return text.length > len ? text.slice(0, len - 1) + "…" : text
}

if (errors.length > 0) {
  for (const e of errors) console.error("drive: " + e)
  console.error(`drive: ${errors.length} failure${errors.length === 1 ? "" : "s"}`)
  process.exit(1)
}
console.log("drive: the five powers driven in headless Edge; the masthead equals the counts of the store; no console error")
