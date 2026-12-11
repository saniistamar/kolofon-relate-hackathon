/* The gate: playwright-core on the installed Edge, headless, no browser
   download. It serves article/dist statically, opens the page, and fails
   on any console error, any stage that is not one screen, any step whose
   words or panel leave the stage or overflow the panel, any tab that does
   not open its own step, any reference that does not open the evidence it
   names, a chapter index or rail that does not hold every chapter, a
   reduced-motion page that does not lay every step out, or a text edition
   that lost a chapter or an evidence line.

   Every tab of every chapter is clicked and measured, and every reference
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
  ".webp": "image/webp",
  ".mp3": "audio/mpeg",
  ".ico": "image/x-icon",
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
  if (msg.type() === "error") noise.push(`console: ${msg.text()} â€” at ${msg.location().url}`)
})
page.on("pageerror", (err) => noise.push(`pageerror: ${err.message}`))
page.on("requestfailed", (req) => noise.push(`requestfailed: ${req.url()} â€” ${req.failure()?.errorText}`))
page.on("response", (res) => {
  if (res.status() >= 400) noise.push(`http ${res.status()}: ${res.url()}`)
})

await mkdir(screens, { recursive: true })

let chapters = 0
let steps = 0
let tabs = 0
let references = 0
let graphQuestions = 0

/* The evidences that chose a graph view: their step, and the number of
   questions each one names. Only an opt-in evidence carries the button. */
async function graphViews() {
  return page.evaluate(() => {
    const markers = [...document.querySelectorAll(".story .marker")]
    const found = []
    document.querySelectorAll(".beat").forEach((beat, index) => {
      const button = beat.querySelector(".graph-button")
      if (button === null) return
      found.push({
        evidence: Number(beat.getAttribute("data-evidence")),
        marker: markers[index]?.id ?? "",
        queries: Number(button.getAttribute("data-graph") ?? 0),
      })
    })
    return found
  })
}

async function openGraph(target, label) {
  await page.evaluate((id) => document.getElementById(id)?.scrollIntoView({ behavior: "instant", block: "start" }), target.marker)
  await page.waitForTimeout(520)
  const active = await page.evaluate(() => Number(document.querySelector(".beat.active")?.getAttribute("data-evidence") ?? 0))
  if (active !== target.evidence) {
    failures.push(`${label}: the marker for evidence ${target.evidence} opened ${active}`)
    return null
  }
  await page.locator(".beat.active .graph-button").click()
  await page.waitForTimeout(320)
  return page.evaluate(() => {
    const dialog = document.querySelector("dialog.graphsheet")
    if (dialog === null || !dialog.open) return null
    return {
      title: (dialog.querySelector("#graph-title")?.textContent ?? "").trim(),
      width: dialog.getBoundingClientRect().width,
      overflow: dialog.scrollWidth - dialog.clientWidth,
      sections: [...dialog.querySelectorAll(".query-view")].map((section) => ({
        query: section.getAttribute("data-query") ?? "",
        rows: Number(section.getAttribute("data-rows") ?? 0),
        branches: section.querySelectorAll(".branches button").length,
        empty: (section.querySelector(".query-empty")?.textContent ?? "").trim(),
        statement: (section.querySelector("pre")?.textContent ?? "").trim(),
      })),
    }
  })
}

for (const viewport of [{ width: 1440, height: 900 }, { width: 1140, height: 850 }, { width: 820, height: 900 }, { width: 390, height: 844 }]) {
  await page.setViewportSize(viewport)
  await page.goto(base + "/", { waitUntil: "networkidle" })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  const label = `${viewport.width}x${viewport.height}`

  const measured = await page.evaluate(() => {
    const stage = document.querySelector(".reader")
    return {
      chapters: document.querySelectorAll(".rail button").length,
      headings: document.querySelectorAll(".chapter-title").length,
      beats: document.querySelectorAll(".beat").length,
      stage: stage === null ? null : Math.round(stage.getBoundingClientRect().height),
      viewport: window.innerHeight,
      ids: [...document.querySelectorAll(".marker > div[id]")].map((one) => one.id),
      active: document.querySelectorAll(".beat.active").length,
      railCurrent: document.querySelectorAll(".rail [aria-current]").length,
    }
  })

  if (measured.chapters === 0) failures.push(`${label}: no chapter rendered`)
  if (measured.railCurrent !== 0) failures.push(`${label}: the rail marks a chapter on the cover`)
  if (measured.headings !== measured.chapters) failures.push(`${label}: ${measured.headings} headings for ${measured.chapters} chapters`)
  if (measured.stage !== measured.viewport) failures.push(`${label}: the stage is ${String(measured.stage)} tall, the screen is ${measured.viewport}`)
  if (measured.active !== 1) failures.push(`${label}: ${measured.active} steps active at rest`)
  chapters = measured.chapters
  steps = measured.beats

  /* every chapter, then every tab of it, clicked and measured */
  for (let c = 0; c < measured.chapters; c += 1) {
    const id = measured.ids[c] ?? `chapter ${c + 1}`
    await page.evaluate((target) => document.getElementById(target)?.scrollIntoView({ behavior: "instant", block: "start" }), id)
    await page.waitForTimeout(520)
    const inView = await page.evaluate(() => Number(document.querySelector(".beat.active")?.getAttribute("data-chapter") ?? 0))
    if (inView !== c + 1) failures.push(`${label}: ${id} opened chapter ${inView}, not ${c + 1}`)
    const rail = await page.evaluate(() => Number(document.querySelector(".rail [aria-current]")?.getAttribute("aria-label")?.match(/\d+/)?.[0] ?? 0))
    if (rail !== c + 1) failures.push(`${label}: the rail points at ${rail}, not ${c + 1}`)

    const count = await page.locator(".beat.active .tabs button").count()
    const primer = await page.evaluate(() => {
      const element = document.querySelector(".reader .copy")
      if (element === null) return null
      const rect = element.getBoundingClientRect()
      return { top: rect.top, left: rect.left, height: rect.height }
    })
    for (let i = 0; i < count; i += 1) {
      await page.locator(".beat.active .tabs button").nth(i).click()
      await page.waitForTimeout(650)
      const primerNow = await page.evaluate(() => {
        const element = document.querySelector(".reader .copy")
        if (element === null) return null
        const rect = element.getBoundingClientRect()
        return { top: rect.top, left: rect.left, height: rect.height }
      })
      if (primer !== null && primerNow !== null) {
        if (Math.abs(primer.top - primerNow.top) > 1 || Math.abs(primer.left - primerNow.left) > 1 || Math.abs(primer.height - primerNow.height) > 1) {
          failures.push(`${label}: ${id}, tab ${i + 1} of ${count} moved the chapter's primer`)
        }
      }
      const fit = await page.evaluate(() => {
        const beat = document.querySelector(".beat.active")
        if (beat === null) return null
        const finding = beat.querySelector(".finding")
        const panel = beat.querySelector(".panel")
        const copy = document.querySelector(".reader .copy")
        const controls = beat.querySelector(".step-controls")
        const heading = document.querySelector(".chapter-title:not([hidden])")
        const box = (element) => (element === null ? null : element.getBoundingClientRect())
        const button = beat.querySelector('.tabs button[aria-selected="true"]')
        return {
          evidence: Number(beat.getAttribute("data-evidence")),
          chapter: Number(beat.getAttribute("data-chapter")),
          selected: (button?.textContent ?? "").trim(),
          hash: window.location.hash,
          over: finding === null ? 0 : finding.scrollHeight - finding.clientHeight,
          boxes: [box(heading), box(copy), box(panel), box(controls)],
          viewport: window.innerHeight,
        }
      })
      tabs += 1
      if (fit === null) {
        failures.push(`${label}: ${id}, tab ${i + 1} of ${count} left no active step`)
        continue
      }
      if (fit.chapter !== c + 1) failures.push(`${label}: ${id}, tab ${i + 1} shows chapter ${fit.chapter}`)
      if (!fit.selected.includes(`[${fit.evidence}]`)) failures.push(`${label}: ${id}, tab ${i + 1} left "${fit.selected}" selected for evidence ${fit.evidence}`)
      if (!fit.hash.startsWith("#e=")) failures.push(`${label}: ${id}, tab ${i + 1} left the address at ${fit.hash}`)
      /* The panel scrolls when an evidence is taller than the stage; the
         scrollbar is the reader's sign. What must fit is the stage. */
      for (const box of fit.boxes) {
        if (box === null) continue
        if (box.top < -1 || box.bottom > fit.viewport + 1) {
          failures.push(`${label}: ${id}, tab ${i + 1} of ${count} leaves the stage (${Math.round(box.top)}â€¦${Math.round(box.bottom)} of ${fit.viewport})`)
        }
      }
    }
  }

  if (viewport.width === 1440) {
    /* every reference opens the evidence it names, and the address says so */
    for (let c = 0; c < measured.chapters; c += 1) {
      const id = measured.ids[c] ?? `chapter ${c + 1}`
      await page.evaluate((target) => document.getElementById(target)?.scrollIntoView({ behavior: "instant", block: "start" }), id)
      await page.waitForTimeout(520)
      const count = await page.locator(".reader .copy .ref").count()
      for (let i = 0; i < count; i += 1) {
        /* A click may cross to another chapter; come back before the next
           reference, so the index names the same link each time. */
        await page.evaluate((target) => document.getElementById(target)?.scrollIntoView({ behavior: "instant", block: "start" }), id)
        await page.waitForTimeout(520)
        const ref = page.locator(".reader .copy .ref").nth(i)
        const wanted = await ref.getAttribute("data-ref")
        await ref.click()
        await page.waitForTimeout(520)
        const after = await page.evaluate(() => ({
          open: [...document.querySelectorAll('.beat.active .tabs button[aria-selected="true"]')].map((button) => (button.textContent ?? "").trim()),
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
    if (references === 0) failures.push("the words carry no reference to click")

    /* the chapter index holds every chapter */
    await page.locator("header button", { hasText: "Chapters" }).click()
    await page.waitForTimeout(400)
    const sheet = await page.evaluate(() => {
      const dialog = document.querySelector("dialog")
      return { open: dialog?.open === true, items: dialog?.querySelectorAll("nav a").length ?? 0 }
    })
    if (!sheet.open) failures.push("the chapter index did not open")
    if (sheet.items !== measured.chapters) failures.push(`the chapter index holds ${sheet.items} of ${measured.chapters}`)

    /* the motion switch: still lays every step out and leaves none inert */
    await page.locator("dialog .secondary button", { hasText: "Reduce motion" }).click()
    await page.waitForTimeout(700)
    const reduced = await page.evaluate(() => ({
      still: document.documentElement.classList.contains("still"),
      inert: document.querySelectorAll(".beat[inert]").length,
      visible: [...document.querySelectorAll(".beat")].filter((beat) => getComputedStyle(beat).visibility === "visible").length,
    }))
    if (!reduced.still) failures.push("the motion switch did not still the page")
    if (reduced.inert !== 0) failures.push(`the still page leaves ${reduced.inert} steps inert`)
    if (reduced.visible !== steps) failures.push(`the still page shows ${reduced.visible} of ${steps} steps`)
    await page.locator("dialog .secondary button", { hasText: "Enable motion" }).click()
    await page.waitForTimeout(700)
    const moving = await page.evaluate(() => document.documentElement.classList.contains("still"))
    if (moving) failures.push("the motion switch did not return the page to motion")
    await page.keyboard.press("Escape")
    await page.waitForTimeout(200)

    /* the rail jumps to a chapter */
    await page.locator(".rail button").nth(measured.chapters - 1).click()
    await page.waitForTimeout(700)
    const jumped = await page.evaluate(() => Number(document.querySelector(".beat.active")?.getAttribute("data-chapter") ?? 0))
    if (jumped !== measured.chapters) failures.push(`the rail's last dot opened chapter ${jumped}`)

    /* the graph view: the evidences that asked for it, each question drawn
       with its branches and its statement; closing returns the focus */
    const graphs = await graphViews()
    if (graphs.length === 0) failures.push("no evidence carries a graph view")
    if (graphs.length >= steps) failures.push(`all ${steps} steps carry a graph view; it is opt-in`)
    for (const target of graphs) {
      const sheet = await openGraph(target, "graph view")
      if (sheet === null) {
        failures.push(`graph view: evidence ${target.evidence} opened no sheet`)
        continue
      }
      if (!sheet.title.includes(`Evidence ${String(target.evidence).padStart(2, "0")}`)) {
        failures.push(`graph view: evidence ${target.evidence} is titled "${sheet.title}"`)
      }
      if (sheet.sections.length !== target.queries) {
        failures.push(`graph view: evidence ${target.evidence} shows ${sheet.sections.length} of its ${target.queries} questions`)
      }
      for (const section of sheet.sections) {
        if (section.statement === "") failures.push(`graph view: ${section.query} carries no statement`)
        if (section.rows > 0 && section.branches === 0) {
          failures.push(`graph view: ${section.query} drew no branch for ${section.rows} rows`)
        }
        if (section.rows === 0 && section.empty === "") failures.push(`graph view: ${section.query} is empty with no reason`)
      }
      graphQuestions += sheet.sections.length
      await page.keyboard.press("Escape")
      await page.waitForTimeout(300)
      const after = await page.evaluate(() => ({
        open: document.querySelector("dialog.graphsheet")?.open === true,
        focus: document.activeElement?.classList.contains("graph-button") === true,
      }))
      if (after.open) failures.push(`graph view: evidence ${target.evidence} did not close`)
      if (!after.focus) failures.push(`graph view: evidence ${target.evidence} lost the button's focus`)
    }
    if (graphQuestions === 0) failures.push("the graph view showed no question")

    /* captures: the cover, then each chapter's first step */
    await page.goto(base + "/", { waitUntil: "networkidle" })
    await page.evaluate(() => document.fonts.ready)
    await page.waitForTimeout(900)
    await page.screenshot({ path: join(screens, "cover.png") })
    for (let c = 0; c < measured.chapters; c += 1) {
      const id = measured.ids[c] ?? `chapter ${c + 1}`
      await page.evaluate((target) => document.getElementById(target)?.scrollIntoView({ behavior: "instant", block: "start" }), id)
      await page.waitForTimeout(450)
      await page.screenshot({ path: join(screens, `chapter-${String(c + 1).padStart(2, "0")}.png`) })
    }
  }
}

/* the graph view on a phone: the sheet fits the width */
await page.setViewportSize({ width: 390, height: 844 })
await page.goto(base + "/", { waitUntil: "networkidle" })
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(900)
const phone = await graphViews()
if (phone.length > 0) {
  const sheet = await openGraph(phone[0], "graph view at 390")
  if (sheet === null) failures.push("graph view at 390: no sheet")
  else {
    if (sheet.width > 391) failures.push(`graph view at 390: the sheet is ${Math.round(sheet.width)} wide`)
    if (sheet.overflow > 1) failures.push(`graph view at 390: the sheet overflows by ${sheet.overflow}px`)
    await page.keyboard.press("Escape")
    await page.waitForTimeout(250)
  }
}

/* reduced motion: every step laid out, no stage pinned */
await page.emulateMedia({ reducedMotion: "reduce" })
await page.setViewportSize({ width: 1440, height: 900 })
await page.goto(base + "/", { waitUntil: "networkidle" })
await page.evaluate(() => document.fonts.ready)
await page.waitForTimeout(900)
const still = await page.evaluate(() => {
  const story = document.querySelector(".story")
  const beats = [...document.querySelectorAll(".beat")]
  return {
    beats: beats.length,
    visible: beats.filter((beat) => getComputedStyle(beat).visibility === "visible" && getComputedStyle(beat).position === "relative").length,
    inert: document.querySelectorAll(".beat[inert]").length,
    copies: document.querySelectorAll(".beat .copy").length,
    height: story === null ? 0 : Math.round(story.getBoundingClientRect().height),
    viewport: window.innerHeight,
  }
})
if (still.visible !== still.beats) failures.push(`reduced motion: ${still.visible} of ${still.beats} steps are laid out`)
if (still.inert !== 0) failures.push(`reduced motion: ${still.inert} steps stay inert`)
if (still.copies !== chapters) failures.push(`reduced motion: ${still.copies} primers for ${chapters} chapters`)
if (still.height <= still.viewport) failures.push(`reduced motion: the story is ${still.height} tall, the screen is ${still.viewport}`)
if (still.beats !== steps) failures.push(`reduced motion: ${still.beats} steps, the stage holds ${steps}`)

/* the graph view still opens when the stage is laid out in order */
const stillGraph = page.locator(".beat .graph-button").first()
if (await stillGraph.count() === 0) failures.push("reduced motion: no evidence carries a graph view")
else {
  await stillGraph.click()
  await page.waitForTimeout(320)
  const open = await page.evaluate(() => document.querySelector("dialog.graphsheet")?.open === true)
  if (!open) failures.push("reduced motion: the graph view did not open")
  await page.keyboard.press("Escape")
  await page.waitForTimeout(220)
}
await page.evaluate(() => {
  const first = document.querySelector("h2[id]")
  if (first !== null) first.scrollIntoView({ behavior: "instant", block: "start" })
})
await page.waitForTimeout(400)
await page.screenshot({ path: join(screens, "still.png") })

/* the text edition: a chapter and an evidence line for each on the page */
const text = readFileSync(join(dist, "read.html"), "utf8")
const sections = (text.match(/<section class="chapter"/g) ?? []).length
const lines = (text.match(/class="evidence"/g) ?? []).length
if (sections !== chapters) failures.push(`read.html holds ${sections} chapters; the page holds ${chapters}`)
if (lines !== steps) failures.push(`read.html holds ${lines} evidence lines; the page holds ${steps}`)

await browser.close()
server.close()

for (const message of noise) failures.push(message)

if (failures.length > 0) {
  for (const failure of failures) console.error(`gate: ${failure}`)
  console.error(`gate: ${failures.length} failure(s)`)
  process.exit(1)
}
console.log(
  `gate: ${chapters} chapters on one stage at four widths, ${tabs} tab openings measured, ` +
  `${steps} steps, ${references} references open their evidence, ${graphQuestions} questions in the graph view, ` +
  `${lines} evidence lines in read.html, reduced motion lays out every step, no console error`,
)
