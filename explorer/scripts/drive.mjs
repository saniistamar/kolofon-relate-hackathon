/* The gate's driver: playwright-core on the installed Edge, headless,
   no browser download (kolofon/004 D15). Serves explorer/dist
   statically, opens the page, waits for the boot, and drives the five
   powers, recording what each returned. The masthead must equal the
   counts of the store (data/store-manifest.json); any console error
   fails the run. */

import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { existsSync, statSync } from "node:fs"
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

/* --- diorama.html is gone --------------------------------------------- */

if (existsSync(join(repoRoot, "diorama.html"))) {
  errors.push("diorama.html: still in the repository root — it was deleted when the page moved")
} else {
  record("diorama.html: gone from the repository root")
}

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

/* --- the query book: the forty named queries ------------------------ */

await page.click("#qbook-open")
await page.waitForSelector("#qbook:not([hidden]) .q-item", { timeout: 20_000 })
const bookLine = (await page.textContent("#qbook-line")).trim()
record(`query book: ${bookLine}`)

const items = page.locator("#qbook-picker .q-item")
const itemCount = await items.count()
if (itemCount !== 40) {
  errors.push(`query book: ${itemCount} queries in the picker, the book names forty`)
}

/** One query at a time: the result renders in its shape from the baked
 *  asset, with the statement that produced it. */
const bookSummary = []
for (let i = 0; i < itemCount; i++) {
  const item = items.nth(i)
  const qid = (await item.locator(".q-item-id").textContent())?.trim() ?? ""
  await item.click()
  await page.waitForSelector("#qbook-result .q-head .q-id", { timeout: 5_000 })
  const shownId = (await page.textContent("#qbook-result .q-head .q-id"))?.trim() ?? ""
  if (shownId !== qid) {
    errors.push(`query book: picked ${qid}, the pane shows ${shownId}`)
    continue
  }
  const shape = (await page.textContent("#qbook-result .q-head .q-shape"))?.trim() ?? ""
  const status = (await page.textContent("#qbook-result .q-head .q-status"))?.trim() ?? ""
  const meta = (await page.textContent("#qbook-result .q-meta")).replace(/\s+/g, " ").trim()
  const rowsMatch = /(\d[\d,]*) rows?/.exec(meta)
  const rows = rowsMatch !== null ? Number(rowsMatch[1].replaceAll(",", "")) : -1
  const statementShown = (await page.locator("#qbook-result .q-statement pre").count()) > 0
  const noStatement = (await page.locator("#qbook-result .q-nostatement").count()) > 0
  if (!statementShown && !noStatement) {
    errors.push(`query book: ${qid} shows neither its statement nor the reason there is none`)
  }
  if (rows === 0 && (await page.locator("#qbook-result .q-empty").count()) === 0) {
    errors.push(`query book: ${qid} returned 0 rows without its reason shown`)
  }
  const cellCount = await page.locator("#qbook-result .q-table tbody tr").count()
  const valueBlocks = await page.locator("#qbook-result .q-values .q-value").count()
  bookSummary.push(`${qid}: ${rows} rows, shape ${shape}, status ${status}`)
  record(
    `query ${qid}: ${rows} rows, shape ${shape}, status ${status} — ` +
      (noStatement
        ? "no statement (its source is named in the pane)"
        : `statement shown`) +
      `, ${cellCount} table rows, ${valueBlocks} value blocks`,
  )
}
const withRows = bookSummary.filter((s) => !s.includes(": 0 rows")).length
record(`query book: ${itemCount} of 40 rendered with their results — ${withRows} with rows`)

/* The filter narrows the picker and gives it back. */
await page.fill("#qbook-filter", "crawfurd")
const filtered = await page.locator("#qbook-picker .q-item:not([hidden])").count()
await page.fill("#qbook-filter", "")
const restored = await page.locator("#qbook-picker .q-item:not([hidden])").count()
record(`query book: the filter "crawfurd" leaves ${filtered} in the picker; cleared, ${restored}`)
if (filtered === 0 || filtered === itemCount) {
  errors.push(`query book: the filter did not narrow the picker (${filtered} of ${itemCount})`)
}
if (restored !== itemCount) {
  errors.push(`query book: clearing the filter left ${restored} of ${itemCount}`)
}

/* --- the statement box: read-only, linted, honest about refusals ----- */

/** Fill, run, and wait for the run to record itself. */
async function runBox(statement) {
  await page.fill("#qbox-input", statement)
  await page.locator("#qbox-status").evaluate((el) => el.removeAttribute("data-done"))
  await page.click("#qbox-run")
  await page.waitForSelector('#qbox-status[data-done="1"]', { timeout: 30_000 })
  return {
    status: (await page.textContent("#qbox-status")).trim(),
    refusal: (await page.locator("#qbox-out .qbox-refusal").count()) > 0
      ? (await page.textContent("#qbox-out .qbox-refusal")).replace(/\s+/g, " ").trim()
      : null,
    tableRows: await page.locator("#qbox-out .q-table tbody tr").count(),
    firstRow: (await page.locator("#qbox-out .q-table tbody tr").count()) > 0
      ? (await page.locator("#qbox-out .q-table tbody tr").first().textContent()).replace(/\s+/g, " ").trim()
      : null,
  }
}

// A read runs, read-only, and prints its rows.
const boxRead = await runBox(
  "MATCH (n:Name) WHERE n.name CONTAINS 'Crawfurd' RETURN n.name AS name ORDER BY name LIMIT 3",
)
if (boxRead.refusal !== null || boxRead.tableRows !== 3) {
  errors.push(`statement box: the read did not return its three rows — ${JSON.stringify(boxRead)}`)
} else {
  record(`statement box, a read: ${boxRead.status} — first row: ${truncated(boxRead.firstRow ?? "", 90)}`)
}

// A write is refused before the engine sees it.
const boxWrite = await runBox(
  "MATCH (n:Name {name: 'John Crawfurd'}) SET n.marked = true RETURN n.name AS name LIMIT 1",
)
if (boxWrite.refusal === null || !boxWrite.refusal.includes("SET")) {
  errors.push(`statement box: the write was not refused read-only — ${JSON.stringify(boxWrite)}`)
} else {
  record(`statement box, a write: refused by the page — ${truncated(boxWrite.refusal, 160)}`)
}

// A statement the declared model does not hold is refused by the lint.
const boxLint = await runBox("MATCH (n:Banana) RETURN n.name AS name LIMIT 1")
if (boxLint.refusal === null || !boxLint.refusal.includes(":Banana")) {
  errors.push(`statement box: the undeclared label was not refused — ${JSON.stringify(boxLint)}`)
} else {
  record(`statement box, an undeclared label: refused by the page — ${truncated(boxLint.refusal, 160)}`)
}

// The box takes no parameters.
const boxParam = await runBox("MATCH (n:Name {name: $who}) RETURN n.name AS name LIMIT 1")
if (boxParam.refusal === null || !boxParam.refusal.includes("$who")) {
  errors.push(`statement box: the parameter was not refused — ${JSON.stringify(boxParam)}`)
} else {
  record(`statement box, a parameter: refused by the page — ${truncated(boxParam.refusal, 160)}`)
}

// A statement the model holds but the engine refuses: the refusal is printed.
const boxEngine = await runBox("MATCH (n) RETURN made_up_function(n) AS x LIMIT 1")
if (boxEngine.refusal === null || !boxEngine.refusal.startsWith("The engine refused")) {
  errors.push(`statement box: the engine's refusal was not printed — ${JSON.stringify(boxEngine)}`)
} else {
  record(`statement box, an engine refusal: ${truncated(boxEngine.refusal, 200)}`)
}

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
