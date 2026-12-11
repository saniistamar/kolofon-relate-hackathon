/* The gate: playwright-core on the installed Edge, headless, no browser
   download. It serves article/dist statically, opens the page, and fails
   on any console error, any chapter that is not one screen, any panel
   that overflows, a reference that does not open its tab, a chapter index
   that does not open, or a text edition that lost a chapter. Captures go
   to the siege's scratch folder. */

import { createServer } from "node:http"
import { readFile, mkdir } from "node:fs/promises"
import { statSync, readFileSync } from "node:fs"
import { join, dirname, extname } from "node:path"
import { fileURLToPath } from "node:url"
import { chromium } from "playwright-core"

const article = join(dirname(fileURLToPath(import.meta.url)), "..")
const dist = join(article, "dist")
const workshop = join(article, "..", "..", "..")
const screens = join(workshop, ".agents", "work", "kolofon-article-react", "screens")
const failures = []

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".svg": "image/svg+xml",
  ".json": "application/json",
  ".jpg": "image/jpeg",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain",
}

function serve(req, res) {
  const url = new URL(req.url ?? "/", "http://127.0.0.1")
  let path = join(dist, url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname))
  try {
    if (statSync(path).isDirectory()) path = join(path, "index.html")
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
const base = `http://127.0.0.1:${server.address().port}`

const browser = await chromium.launch({ channel: "msedge", headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
const noise = []
page.on("console", (msg) => {
  if (msg.type() === "error") noise.push(`console: ${msg.text()} — at ${msg.location().url}`)
})
page.on("pageerror", (err) => noise.push(`pageerror: ${err.message}`))
page.on("requestfailed", (req) => noise.push(`requestfailed: ${req.url()} — ${req.failure()?.errorText}`))
page.on("response", (res) => {
  if (res.status() >= 400) noise.push(`http ${res.status()}: ${res.url()}`)
})

await mkdir(screens, { recursive: true })

for (const viewport of [{ width: 1440, height: 900 }, { width: 1140, height: 850 }]) {
  await page.setViewportSize(viewport)
  await page.goto(base + "/", { waitUntil: "networkidle" })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)

  const measured = await page.evaluate(() => {
    const chapters = [...document.querySelectorAll(".chapter")]
    const panels = chapters.map((chapter) => {
      const panel = chapter.querySelector(".panel")
      return { id: chapter.id, over: panel.scrollHeight - panel.clientHeight }
    })
    return {
      chapters: chapters.length,
      heights: [...new Set(chapters.map((chapter) => Math.round(chapter.getBoundingClientRect().height)))],
      viewport: window.innerHeight,
      overflowing: panels.filter((panel) => panel.over > 4).map((panel) => panel.id),
      tabs: [...document.querySelectorAll(".tabs button")].length,
      refs: [...document.querySelectorAll(".ref")].length,
      graphs: document.querySelectorAll("svg.graph").length,
      hash: window.location.hash,
    }
  })

  const label = `${viewport.width}x${viewport.height}`
  if (measured.chapters === 0) failures.push(`${label}: no chapter rendered`)
  if (measured.heights.length !== 1 || measured.heights[0] !== measured.viewport) {
    failures.push(`${label}: chapters are ${measured.heights.join(", ")} tall, the screen is ${measured.viewport}`)
  }
  if (measured.overflowing.length > 0) failures.push(`${label}: panels overflow — ${measured.overflowing.join(", ")}`)

  if (viewport.width === 1440) {
    /* a reference opens the tab it names, and the address says so */
    const first = page.locator(".chapter").first()
    await first.scrollIntoViewIfNeeded()
    const ref = first.locator(".ref").first()
    const wanted = await ref.getAttribute("data-ref")
    await ref.click()
    await page.waitForTimeout(400)
    const after = await page.evaluate(() => ({
      open: document.querySelector('.chapter .tabs button[aria-selected="true"]')?.textContent ?? "",
      hash: window.location.hash,
    }))
    if (wanted === null || !after.open.includes(`E${wanted}`)) {
      failures.push(`a reference to E${String(wanted)} left E${after.open.trim()} open`)
    }
    if (!after.hash.startsWith("#e=")) failures.push(`the address did not carry the evidence: ${after.hash}`)

    /* a second tab opens by its tab */
    const second = page.locator(".chapter").nth(1)
    await second.scrollIntoViewIfNeeded()
    await second.locator(".tabs button").nth(1).click()
    await page.waitForTimeout(300)
    const selected = await second.locator('.tabs button[aria-selected="true"]').textContent()
    if (!selected?.includes("E")) failures.push("the second tab did not open")

    /* the chapter index */
    await page.locator("header button", { hasText: "Chapters" }).click()
    await page.waitForTimeout(400)
    const sheet = await page.evaluate(() => {
      const dialog = document.querySelector("dialog")
      return { open: dialog?.open === true, items: dialog?.querySelectorAll("nav a").length ?? 0 }
    })
    if (!sheet.open) failures.push("the chapter index did not open")
    if (sheet.items !== measured.chapters) failures.push(`the chapter index holds ${sheet.items} of ${measured.chapters}`)
    await page.keyboard.press("Escape")
    await page.waitForTimeout(200)

    /* captures */
    await page.goto(base + "/", { waitUntil: "networkidle" })
    await page.waitForTimeout(800)
    await page.screenshot({ path: join(screens, "cover.png") })
    const chapters = await page.locator(".chapter").all()
    for (const [i, section] of chapters.entries()) {
      if (![0, 3, 9, 18, 19, 20, 24, 29].includes(i)) continue
      await section.scrollIntoViewIfNeeded()
      await page.waitForTimeout(500)
      await page.screenshot({ path: join(screens, `chapter-${String(i + 1).padStart(2, "0")}.png`) })
    }
  }
}

/* the text edition */
const text = readFileSync(join(dist, "read.html"), "utf8")
const sections = (text.match(/<section class="chapter"/g) ?? []).length
const lines = (text.match(/class="evidence"/g) ?? []).length
if (sections !== 30) failures.push(`read.html holds ${sections} chapters`)
if (lines < 30) failures.push(`read.html holds ${lines} evidence lines`)

await browser.close()
server.close()

for (const message of noise) failures.push(message)

if (failures.length > 0) {
  for (const failure of failures) console.error(`gate: ${failure}`)
  console.error(`gate: ${failures.length} failure(s)`)
  process.exit(1)
}
console.log(`gate: 30 chapters one screen at two widths, ${lines} evidence lines in read.html, no console error`)
