/* The gate: playwright-core on the installed Edge, headless, no browser
   download. It serves article/dist statically, opens the page, and fails
   on any console error, any chapter that is not one screen, any tab that
   overflows its panel, any reference that does not open the tab it names,
   a chapter index that does not hold every chapter, or a text edition
   that lost a chapter or an evidence line.

   Every tab of every chapter is opened and measured, and every reference
   is clicked: a chapter with five tabs has five chances to be too tall.
   The counts are read from the page, never typed. Captures go to the
   workshop's scratch folder. */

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

let chapters = 0
let tabs = 0
let references = 0

for (const viewport of [{ width: 1440, height: 900 }, { width: 1140, height: 850 }]) {
  await page.setViewportSize(viewport)
  await page.goto(base + "/", { waitUntil: "networkidle" })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  const label = `${viewport.width}x${viewport.height}`

  const measured = await page.evaluate(() => {
    const found = [...document.querySelectorAll(".chapter")]
    return {
      chapters: found.length,
      heights: [...new Set(found.map((chapter) => Math.round(chapter.getBoundingClientRect().height)))],
      viewport: window.innerHeight,
      tabs: [...document.querySelectorAll(".tabs button")].length,
    }
  })

  if (measured.chapters === 0) failures.push(`${label}: no chapter rendered`)
  if (measured.heights.length !== 1 || measured.heights[0] !== measured.viewport) {
    failures.push(`${label}: chapters are ${measured.heights.join(", ")} tall, the screen is ${measured.viewport}`)
  }
  chapters = measured.chapters
  tabs = measured.tabs

  /* every tab is opened and measured against its panel */
  const sections = page.locator(".chapter")
  for (let c = 0; c < measured.chapters; c += 1) {
    const section = sections.nth(c)
    const id = (await section.getAttribute("id")) ?? `chapter ${c + 1}`
    const buttons = section.locator(".tabs button")
    const count = await buttons.count()
    for (let i = 0; i < count; i += 1) {
      await buttons.nth(i).click()
      await page.waitForTimeout(80)
      const fit = await section.evaluate((element) => {
        const panel = element.querySelector(".panel")
        return { over: panel.scrollHeight - panel.clientHeight }
      })
      if (fit.over > 4) failures.push(`${label}: ${id}, tab ${i + 1} of ${count} overflows its panel by ${fit.over}px`)
    }
  }

  if (viewport.width === 1440) {
    /* every reference opens the tab it names, and the address says so */
    for (let c = 0; c < measured.chapters; c += 1) {
      const section = sections.nth(c)
      const id = (await section.getAttribute("id")) ?? `chapter ${c + 1}`
      const refs = section.locator(".ref")
      const count = await refs.count()
      for (let i = 0; i < count; i += 1) {
        const ref = refs.nth(i)
        await ref.scrollIntoViewIfNeeded()
        const wanted = await ref.getAttribute("data-ref")
        await ref.click()
        await page.waitForTimeout(250)
        const after = await page.evaluate(() => ({
          open: [...document.querySelectorAll('.tabs button[aria-selected="true"]')].map((button) => (button.textContent ?? "").trim()),
          hash: window.location.hash,
        }))
        references += 1
        const mark = new RegExp(`\\[${String(wanted)}\\]`)
        if (wanted === null || !after.open.some((text) => mark.test(text))) {
          failures.push(`${id}: a reference to [${String(wanted)}] left ${after.open.join(" / ") || "nothing"} open`)
        }
        if (!after.hash.startsWith("#e=")) failures.push(`${id}: the address did not carry the evidence: ${after.hash}`)
      }
    }

    /* the chapter index holds every chapter */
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

    /* captures: the cover, then a chapter a screen, its first tab open */
    await page.goto(base + "/", { waitUntil: "networkidle" })
    await page.waitForTimeout(800)
    await page.screenshot({ path: join(screens, "cover.png") })
    for (let c = 0; c < measured.chapters; c += 1) {
      await sections.nth(c).scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)
      await page.screenshot({ path: join(screens, `chapter-${String(c + 1).padStart(2, "0")}.png`) })
    }
  }
}

/* the text edition: a chapter and an evidence line for each on the page */
const text = readFileSync(join(dist, "read.html"), "utf8")
const sections = (text.match(/<section class="chapter"/g) ?? []).length
const lines = (text.match(/class="evidence"/g) ?? []).length
if (sections !== chapters) failures.push(`read.html holds ${sections} chapters; the page holds ${chapters}`)
if (lines !== tabs) failures.push(`read.html holds ${lines} evidence lines; the page holds ${tabs}`)

await browser.close()
server.close()

for (const message of noise) failures.push(message)

if (failures.length > 0) {
  for (const failure of failures) console.error(`gate: ${failure}`)
  console.error(`gate: ${failures.length} failure(s)`)
  process.exit(1)
}
console.log(
  `gate: ${chapters} chapters one screen at two widths, ${tabs} tabs opened without overflow, ` +
  `${references} references open their tab, ${lines} evidence lines in read.html, no console error`,
)
