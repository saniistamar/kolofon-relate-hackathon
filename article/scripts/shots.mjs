/* The gate's driver: playwright-core on the installed Edge, headless,
   no browser download (D15). Serves article/dist statically, opens the
   page, fails on any console error, and screenshots each act into the
   siege's scratch folder. */

import { createServer } from "node:http"
import { readFile, mkdir } from "node:fs/promises"
import { statSync } from "node:fs"
import { join, dirname, extname } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright-core"

const article = join(dirname(fileURLToPath(import.meta.url)), "..")
const dist = join(article, "dist")
const workshop = join(article, "..", "..", "..")
const screens = join(workshop, ".agents", "work", "kolofon-siege", "screens")

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain",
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
  if (res.status() >= 400) errors.push(`http ${res.status()}: ${res.url()}`)
})

await mkdir(screens, { recursive: true })
await page.goto(base + "/", { waitUntil: "networkidle" })
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(2000)
await clipShot("section.hero", join(screens, "act-00-hero.png"))

const acts = await page.locator("section.passage").all()
for (const [i, section] of acts.entries()) {
  await clipShotAt(section, join(screens, `act-${String(i + 1).padStart(2, "0")}.png`))
}

await clipShotAt(page.locator("#reveal"), join(screens, "reveal.png"))
await clipShotAt(page.locator("footer"), join(screens, "footer.png"))

await page.goto(base + "/read.html", { waitUntil: "networkidle" })
await page.waitForTimeout(400)
await page.screenshot({ path: join(screens, "text-edition.png") })

await browser.close()
server.close()

/* A section is scrolled below the fixed header, then captured by a
   page-absolute clip with a small margin, so flush-set numerals are
   not shaved by the element box's rounding. */
async function clipShot(selector, path) {
  await clipShotAt(page.locator(selector), path)
}
async function clipShotAt(target, path) {
  await target.scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollBy(0, -140))
  await page.waitForTimeout(1100)
  const box = await target.boundingBox()
  const scrollY = await page.evaluate(() => window.scrollY)
  const docWidth = await page.evaluate(() => document.documentElement.scrollWidth)
  const docHeight = await page.evaluate(() => document.documentElement.scrollHeight)
  const x = Math.max(0, box.x - 16)
  const y = Math.max(0, box.y + scrollY - 8)
  const width = Math.min(box.width + 32, docWidth - x)
  const height = Math.min(box.height + 16, docHeight - y)
  await page.screenshot({ path, fullPage: true, clip: { x, y, width, height } })
}

if (errors.length > 0) {
  for (const e of errors) console.error("shots: " + e)
  console.error(`shots: ${errors.length} console error${errors.length === 1 ? "" : "s"}`)
  process.exit(1)
}
console.log(`shots: ${acts.length + 4} screenshots in ${screens.replace(workshop + "\\", "")}; no console error`)
