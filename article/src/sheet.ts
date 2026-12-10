/* The sheets: the chapters index, the about page, the object sheet and
   the statement dialog — one native dialog, four pages. */

import type { ActsData, Query } from "./types"
import { el, elNS } from "./shapes"
import { parseDoc, fillParagraph } from "./prose"

export type SheetPage = "chapters" | "about" | "object" | { statement: Query }

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export interface Sheet {
  open(page: SheetPage): void
  close(): void
  isOpen(): boolean
}

export function initSheet(
  dialog: HTMLDialogElement,
  body: HTMLElement,
  data: ActsData,
  docs: { about: string; object: string },
  go: (id: string) => void,
  motion: { still: boolean; toggle(): void },
): Sheet {
  function open(page: SheetPage): void {
    if (dialog.open) dialog.close()
    body.replaceChildren()
    body.append(head(page))
    if (page === "chapters") body.append(...chapters())
    if (page === "about") body.append(...about())
    if (page === "object") body.append(...object())
    if (typeof page !== "string") body.append(...statement(page.statement))
    dialog.showModal()
    document.body.style.overflow = "hidden"
  }
  function close(): void {
    if (dialog.open) dialog.close()
    document.body.style.overflow = ""
  }
  function isOpen(): boolean {
    return dialog.open
  }
  function head(page: SheetPage): HTMLElement {
    const head = el("div", "sheetHead")
    const title =
      page === "chapters" ? "Chapters" : page === "about" ? "About Kolofon" : page === "object" ? "The lontar" : "The statement"
    const h2 = el("h2", undefined, title)
    h2.id = "sheet-title"
    const closeBtn = el("button", "close")
    closeBtn.setAttribute("aria-label", "Close")
    const svg = elNS("svg")
    svg.setAttribute("viewBox", "0 0 30 30")
    const path = elNS("path")
    path.setAttribute("d", "M5 5L25 25M25 5L5 25")
    svg.append(path)
    closeBtn.append(svg)
    closeBtn.addEventListener("click", close)
    head.append(h2, closeBtn)
    return head
  }
  function chapters(): HTMLElement[] {
    const nav = el("nav")
    data.acts.forEach((act, i) => {
      const a = el("a") as HTMLAnchorElement
      a.href = `#${act.id}`
      a.addEventListener("click", (e) => {
        e.preventDefault()
        close()
        go(act.id)
      })
      const small = el("small", undefined, pad(i + 1))
      a.append(small, document.createTextNode(act.title))
      const movement = el("em", undefined, act.movement)
      a.append(movement)
      nav.append(a)
    })
    const secondary = el("div", "secondary")
    const sources = el("button", undefined, "Sources & notes")
    sources.addEventListener("click", () => {
      close()
      go("sources")
    })
    const text = el("a") as HTMLAnchorElement
    text.textContent = "Text edition"
    text.href = "read.html"
    const stillBtn = el("button", undefined, motion.still ? "Enable motion" : "Reduce motion")
    stillBtn.addEventListener("click", () => {
      motion.toggle()
      stillBtn.textContent = motion.still ? "Enable motion" : "Reduce motion"
    })
    secondary.append(sources, text, stillBtn)
    return [nav, secondary]
  }
  function about(): HTMLElement[] {
    const doc = parseDoc(docs.about)
    const paras = doc.paragraphs.map((p) => {
      const node = el("p")
      fillParagraph(node, p)
      return node
    })
    const digest = el("p", "note")
    digest.textContent = `Store digest · ${data.digest}`
    if (data.fixture) {
      const fixture = el("p", "note")
      fixture.textContent =
        "The data on this page is a fixture, written by hand while the bake is still to run. Every number will come from the store once the bake lands; nothing here pretends otherwise."
      paras.push(fixture)
    }
    paras.push(digest)
    return paras
  }
  function object(): HTMLElement[] {
    const doc = parseDoc(docs.object)
    const paras = doc.paragraphs.map((p) => {
      const node = el("p")
      fillParagraph(node, p)
      return node
    })
    /* F4: the page says which proportions the plate used. */
    const plate = data.plate
    const which = el("p", "note")
    which.textContent = plate
      ? `The model reads its proportions from the baked row of ${plate.record}, field ${plate.source}: ${plate.leaves} leaves, ${plate.leafMm[0]} by ${plate.leafMm[1]} millimetres, ${plate.linesPerLeaf} lines to a leaf, ${plate.holes} holes.`
      : `The model falls back to the designer's constants — 63 leaves, 35 by 280 millimetres, 4 lines to a leaf, 3 holes — because the bake carries no row for the plate yet.`
    paras.push(which)
    return paras
  }
  function statement(q: Query): HTMLElement[] {
    const h3 = el("h3", undefined, q.question)
    const source = el("p", "note", q.source ?? "")
    const pre = el("pre")
    const code = el("code")
    code.textContent = q.statement
    pre.append(code)
    const count = el("p", "note")
    if (data.fixture) {
      count.textContent =
        q.provisional === true
          ? `A placeholder, written by hand while the bake is still to run: the bake replaces it with the query file's statement, and the query book's lint checks that statement against the declared model. The fixture records ${q.rows} row${q.rows === 1 ? "" : "s"} behind this panel. This sheet makes no claim that the placeholder ran against the graph.`
          : `The fixture records ${q.rows} row${q.rows === 1 ? "" : "s"} behind this panel. This sheet makes no claim that the statement ran against the graph.`
    } else {
      count.textContent =
        q.rows === 0
          ? `The statement ran against the graph and returned no rows: ${q.empty ?? "no reason recorded"}.`
          : `The statement ran against the graph, in the dialect of relate, and returned ${q.rows} row${q.rows === 1 ? "" : "s"}. The panel shows the recorded finding with its editorial context.`
    }
    const back = el("button", "inspect", "Back")
    back.addEventListener("click", close)
    return [h3, source, pre, count, back]
  }
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault()
    close()
  })
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) close()
  })
  return { open, close, isOpen }
}
