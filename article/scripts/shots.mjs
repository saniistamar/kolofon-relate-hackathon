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
/* D1: the captures are taken at the page's own width — a viewport
   screenshot, never a page-absolute clip, so a clipped word cannot be
   read as a page defect. */
await page.screenshot({ path: join(screens, "act-00-hero.png") })

const acts = await page.locator("section.passage").all()
for (const [i, section] of acts.entries()) {
  await section.scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollBy(0, -140))
  await page.waitForTimeout(1200)
  await page.screenshot({ path: join(screens, `act-${String(i + 1).padStart(2, "0")}.png`) })
}

/* D1 at three widths: the defect act, at 1024 and 768. */
for (const width of [1024, 768]) {
  await page.setViewportSize({ width, height: 900 })
  const defect = page.locator("section.passage").nth(4)
  await defect.scrollIntoViewIfNeeded()
  await page.evaluate(() => window.scrollBy(0, -120))
  await page.waitForTimeout(900)
  await page.screenshot({ path: join(screens, `act-05-w${width}.png`) })
}
await page.setViewportSize({ width: 1440, height: 900 })

await page.locator("#reveal").scrollIntoViewIfNeeded()
await page.evaluate(() => window.scrollBy(0, -140))
await page.waitForTimeout(1200)
await page.screenshot({ path: join(screens, "reveal.png") })

await page.locator("footer").scrollIntoViewIfNeeded()
await page.waitForTimeout(600)
await page.screenshot({ path: join(screens, "footer.png") })

await page.goto(base + "/read.html", { waitUntil: "networkidle" })
await page.waitForTimeout(400)
await page.screenshot({ path: join(screens, "text-edition.png") })

await browser.close()
server.close()

if (errors.length > 0) {
  for (const e of errors) console.error("shots: " + e)
  console.error(`shots: ${errors.length} console error${errors.length === 1 ? "" : "s"}`)
  process.exit(1)
}
console.log(`shots: ${acts.length + 7} screenshots at the page's own widths in ${screens.replace(workshop + "\\", "")}; no console error`)
