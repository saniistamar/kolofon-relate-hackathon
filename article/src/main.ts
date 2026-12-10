/* The article: ten acts in five movements, every scene fed by a named
   query baked from the store. Every number, row and quotation on the
   page is read from article/data/acts.json (D6); the editorial prose
   comes from article/content/prose/ and is marked provisional there. */

import "@fontsource/instrument-serif/400.css"
import "@fontsource/instrument-serif/400-italic.css"
import "@fontsource/newsreader/400.css"
import "@fontsource/newsreader/400-italic.css"
import "@fontsource/newsreader/latin-ext-400.css"
import "@fontsource/newsreader/latin-ext-400-italic.css"
import "@fontsource/geist-sans/400.css"
import "@fontsource/geist-sans/500.css"
import "@fontsource/geist-sans/600.css"
import "./style.css"

import { gsap } from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import data from "../data/acts.json"
import coverSource from "../content/prose/cover.md?raw"
import aboutSource from "../content/prose/about.md?raw"
import objectSource from "../content/prose/object.md?raw"
import footerSource from "../content/prose/footer.md?raw"
import afterwordSource from "../content/prose/afterword.md?raw"
import act01Source from "../content/prose/act-01.md?raw"
import act02Source from "../content/prose/act-02.md?raw"
import act03Source from "../content/prose/act-03.md?raw"
import act04Source from "../content/prose/act-04.md?raw"
import act05Source from "../content/prose/act-05.md?raw"
import act06Source from "../content/prose/act-06.md?raw"
import act07Source from "../content/prose/act-07.md?raw"
import act08Source from "../content/prose/act-08.md?raw"
import act09Source from "../content/prose/act-09.md?raw"
import act10Source from "../content/prose/act-10.md?raw"
import { initPlate } from "./plate"
import { initThread, type Thread } from "./thread"
import { initPanel, type Panel } from "./panel"
import { initSheet, type Sheet } from "./sheet"
import { initSound } from "./audio"
import { initReveal } from "./reveal"
import { el } from "./shapes"
import { parseDoc, slot, fillParagraph } from "./prose"
import type { ActsData, Act, Query } from "./types"

const acts = data as unknown as ActsData

/* The prose lives once, in the files (F2): the page reads them at
   build time, the text edition reads the same files, and acts.json
   does not carry prose. */
const proseById = new Map<string, string[]>()
for (const source of [
  act01Source,
  act02Source,
  act03Source,
  act04Source,
  act05Source,
  act06Source,
  act07Source,
  act08Source,
  act09Source,
  act10Source,
]) {
  const doc = parseDoc(source)
  const id = doc.fields.get("id")
  if (id) proseById.set(id, doc.paragraphs)
}

gsap.registerPlugin(ScrollTrigger)

const pad = (n: number): string => String(n).padStart(2, "0")

let still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
let destroyPlate: (() => void) | null = null
let gsapContext: gsap.Context | null = null
let sheet: Sheet

/* ------------------------------------------------------------------ */
/* The hero, from the provisional prose of the cover.                 */
/* ------------------------------------------------------------------ */

const cover = parseDoc(coverSource)
const titleEl = document.getElementById("title")
const deckEl = document.getElementById("deck")
const coverTitle = cover.fields.get("title") ?? "Kolofon"
const plainTitle = coverTitle.replace(/\*/g, "")
if (titleEl) {
  titleEl.setAttribute("aria-label", plainTitle)
  for (const raw of coverTitle.split(" ")) {
    const italic = /^\*.+\*$/.test(raw)
    const word = raw.replace(/\*/g, "")
    const span = el("span")
    const inner = el(italic ? "em" : "span")
    inner.textContent = word
    span.append(inner)
    titleEl.append(span, document.createTextNode(" "))
  }
}
if (deckEl) {
  const deck = cover.fields.get("deck")
  if (deck) fillParagraph(deckEl, deck)
}

/* ------------------------------------------------------------------ */
/* The acts.                                                          */
/* ------------------------------------------------------------------ */

const foundWalk = document.getElementById("walk")
if (!foundWalk) throw new Error("the walk is missing")
const walkEl: HTMLElement = foundWalk
const threads: Thread[] = []
const panels: { panel: Panel; pin: HTMLElement; wrap: HTMLElement }[] = []

function renderAct(act: Act, actIndex: number): void {
  const section = el("section", "passage")
  section.id = act.id
  section.dataset.ch = String(actIndex + 1)

  const prose = el("div", "prose")
  const kicker = el("p", "movement")
  kicker.textContent = act.movement
  prose.append(kicker)
  const h2 = el("h2", undefined, act.title)
  prose.append(h2)

  let pin: HTMLElement | null = null
  const paragraphs = proseById.get(act.id) ?? act.prose ?? []
  paragraphs.forEach((paragraphText) => {
    const p = el("p")
    fillParagraph(p, paragraphText)
    if (act.thread.pin.length > 0 && paragraphText.includes(act.thread.pin)) {
      pin = el("sup")
      pin.setAttribute("aria-label", `Evidence ${pad(actIndex + 1)}`)
      pin.textContent = `[${actIndex + 1}]`
      p.append(pin)
    }
    prose.append(p)
  })
  if (paragraphs.length === 0) {
    prose.append(el("p", undefined, "This act's prose has not been written yet."))
  }
  if (!pin && paragraphs.length > 0 && (act.queries.length > 0 || act.thread.pin.length > 0)) {
    const last = prose.querySelector("p:last-of-type")
    pin = el("sup")
    pin.setAttribute("aria-label", `Evidence ${pad(actIndex + 1)}`)
    pin.textContent = `[${actIndex + 1}]`
    last?.append(pin)
  }
  section.append(prose)

  if (act.queries.length > 0) {
    const panel = initPanel(act, actIndex, (q: Query) => sheet.open({ statement: q }))
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("class", "thread")
    svg.setAttribute("aria-hidden", "true")
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path")
    line.setAttribute("pathLength", "1")
    const head = document.createElementNS("http://www.w3.org/2000/svg", "path")
    head.setAttribute("d", "M-8 -4 L0 0 -8 4")
    svg.append(line, head)
    section.append(svg, panel.root)
    if (pin instanceof HTMLElement) {
      threads.push(initThread(section, pin, panel.root, line, head))
      panels.push({ panel, pin, wrap: section })
    }
  }
  walkEl.append(section)
}

for (const [i, act] of acts.acts.entries()) renderAct(act, i)
initReveal(walkEl, acts, afterwordSource)

/* ------------------------------------------------------------------ */
/* The footer: the five datasets and their licences, from the bake,   */
/* and the editorial notes from the provisional prose.                */
/* ------------------------------------------------------------------ */

const refs = document.getElementById("refs")
if (refs) {
  const footer = parseDoc(footerSource)
  const slots = new Map<string, string>()
  for (const paragraph of footer.paragraphs) {
    const s = slot(paragraph)
    slots.set(s.key, s.text)
  }
  const dataCol = el("div")
  dataCol.append(el("h3", undefined, "The data"))
  const dataText = el("p")
  fillParagraph(dataText, slots.get("data") ?? "")
  dataCol.append(dataText)
  const list = el("ul", "datasets")
  for (const attribution of acts.attribution) {
    const li = el("li")
    li.textContent = `${attribution.dataset} — ${attribution.licence}`
    list.append(li)
  }
  dataCol.append(list)
  const digestLine = el("p", "digest")
  digestLine.textContent = `Store digest · ${acts.digest}${acts.fixture ? " · fixture data, not the store" : ""}`
  dataCol.append(digestLine)

  const scholarshipCol = el("div")
  scholarshipCol.append(el("h3", undefined, "Scholarship"))
  const scholarshipText = el("p")
  fillParagraph(scholarshipText, slots.get("scholarship") ?? "")
  scholarshipCol.append(scholarshipText)

  const draftCol = el("div")
  draftCol.append(el("h3", undefined, "Reading the draft"))
  const draftText = el("p")
  fillParagraph(draftText, slots.get("draft") ?? "")
  draftCol.append(draftText)
  const modelBtn = el("button", undefined, "About the model")
  modelBtn.addEventListener("click", () => sheet.open("object"))
  draftCol.append(modelBtn)

  refs.append(dataCol, scholarshipCol, draftCol)
}

/* ------------------------------------------------------------------ */
/* Motion, plates, sheets, sound.                                     */
/* ------------------------------------------------------------------ */

function startPlate(): void {
  destroyPlate?.()
  const canvas = document.getElementById("plate")
  if (canvas instanceof HTMLCanvasElement) {
    destroyPlate = initPlate(canvas, still, acts.plate)
  }
}

function startGsap(): void {
  gsapContext?.revert()
  gsapContext = null
  if (still) return
  gsapContext = gsap.context(() => {
    if (window.scrollY < 10) {
      gsap.from(".title span", { yPercent: 88, opacity: 0, duration: 1.18, stagger: 0.085, ease: "expo.out" })
      gsap.from(".deck,.begin", { y: 12, opacity: 0, duration: 0.82, delay: 0.42, stagger: 0.11, ease: "power3.out" })
    }
    gsap.to(".intro", {
      yPercent: -17,
      opacity: 0,
      ease: "none",
      scrollTrigger: { trigger: ".hero", start: "top top", end: "55% top", scrub: true },
    })
    for (const section of document.querySelectorAll<HTMLElement>(".passage")) {
      const prose = section.querySelector(".prose")
      if (!prose) continue
      gsap.from(prose, {
        opacity: 0.14,
        ease: "none",
        scrollTrigger: { trigger: prose, start: "top 95%", end: "top 68%", scrub: true },
      })
    }
  })
}

function setStill(next: boolean): void {
  still = next
  document.documentElement.classList.toggle("still", still)
  startPlate()
  startGsap()
}
document.documentElement.classList.toggle("still", still)

const soundButton = document.getElementById("sound")
const soundLabel = soundButton?.querySelector("span")
if (soundButton instanceof HTMLButtonElement && soundLabel instanceof HTMLElement) {
  initSound(soundButton, soundLabel)
}

const dialogEl = document.getElementById("sheet")
const sheetBody = document.getElementById("sheet-body")
if (!(dialogEl instanceof HTMLDialogElement) || !sheetBody) throw new Error("the sheet is missing")
sheet = initSheet(
  dialogEl,
  sheetBody,
  acts,
  { about: aboutSource, object: objectSource },
  go,
  { still, toggle: () => setStill(!still) },
)

function go(id: string): void {
  sheet.close()
  requestAnimationFrame(() => {
    const dest = document.getElementById(id)
    if (!dest) return
    history.pushState(null, "", `#${id}`)
    dest.scrollIntoView({ behavior: still ? "instant" : "smooth" })
    dest.setAttribute("tabindex", "-1")
    dest.focus({ preventScroll: true })
  })
}

document.getElementById("begin")?.addEventListener("click", () => go(acts.acts[0]?.id ?? "sources"))
document.getElementById("about")?.addEventListener("click", () => sheet.open("about"))
document.getElementById("to-about")?.addEventListener("click", () => sheet.open("about"))
document.getElementById("to-object")?.addEventListener("click", () => sheet.open("object"))
document.getElementById("chapters")?.addEventListener("click", () => sheet.open("chapters"))
document.getElementById("to-top")?.addEventListener("click", () => go("cover"))
document.getElementById("current")?.addEventListener("click", () => sheet.open("chapters"))

/* ------------------------------------------------------------------ */
/* The header: the current act, the progress line, the reading state. */
/* ------------------------------------------------------------------ */

const masthead = document.getElementById("masthead")
const progress = document.getElementById("progress")
const currentButton = document.getElementById("current")
const currentNum = document.getElementById("current-num")
const currentTitle = document.getElementById("current-title")
const sections = Array.from(document.querySelectorAll<HTMLElement>(".passage"))

function update(): void {
  const y = window.scrollY
  const h = window.innerHeight
  let current = 0
  for (const [i, section] of sections.entries()) {
    const r = section.getBoundingClientRect()
    const pin = section.querySelector("sup")?.getBoundingClientRect()
    if (r.top < h * 0.5 && r.bottom > 0) current = i + 1
    section.classList.toggle("show", !pin || still || (pin.top < h * 0.94 && r.bottom > 0))
  }
  if (current > 0 && currentButton && currentNum && currentTitle) {
    currentButton.hidden = false
    currentNum.textContent = `${pad(current)} / ${pad(sections.length)}`
    currentTitle.textContent = acts.acts[current - 1]?.title ?? ""
  } else if (currentButton) {
    currentButton.hidden = true
  }
  masthead?.classList.toggle("reading", y > h * 0.7)
  if (progress) {
    const total = Math.max(1, document.documentElement.scrollHeight - h)
    progress.style.transform = `scaleX(${y / total})`
  }
}

update()
window.addEventListener("scroll", update, { passive: true })
window.addEventListener("resize", update)

startPlate()
startGsap()
document.fonts?.ready.then(() => {
  ScrollTrigger.refresh()
  update()
  if (location.hash && window.scrollY === 0) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView()
  }
})
