/* The text edition: the same chapters, as one page without JavaScript.

   The prose is walked as React elements, not rendered: a <Ref> becomes a
   link to its evidence's line, a <Quoted> a quotation, a <Cite> a link.
   Each chapter's evidence is listed under it, one line a tab, with the
   questions that fed it and how many rows they answered. */

import { Children, isValidElement, type ReactElement, type ReactNode } from "react"
import { Cite } from "./parts/Cite"
import { Quoted } from "./parts/Quoted"
import { Ref } from "./parts/Ref"
import { read, type ChapterEntry } from "./store"
import type { ArticleData, Chapter } from "./types"

const esc = (text: string): string =>
  text.replace(/[&<>"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character] ?? character)

interface Props {
  readonly children?: ReactNode
  readonly href?: string
  readonly to?: string
  readonly className?: string
  readonly [key: string]: unknown
}

function propsOf(node: ReactElement): Props {
  return node.props as Props
}

function numbers(entries: readonly ChapterEntry[]): ReadonlyMap<string, number> {
  const index = new Map<string, number>()
  for (const chapter of entries) for (const evidence of chapter.evidence) {
    if (evidence.id !== null) index.set(evidence.id, evidence.number)
  }
  return index
}

function proseOf(node: ReactNode, at: ReadonlyMap<string, number>): string {
  if (node === null || node === undefined || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return esc(String(node))
  if (Array.isArray(node)) return node.map((child) => proseOf(child, at)).join("")
  if (!isValidElement(node)) return ""
  const props = propsOf(node)
  const inside = proseOf(props.children, at)
  if (node.type === Ref) {
    const number = at.get(String(props.to ?? ""))
    return number === undefined ? inside : `<a href="#e${number}">${inside}</a><sup class="ev">[${number}]</sup>`
  }
  if (node.type === Quoted) return `<q>${inside}</q>`
  if (node.type === Cite) return `<a href="${esc(String(props.href ?? ""))}">${inside}</a>`
  if (typeof node.type === "string") {
    if (node.type === "br") return "<br>"
    if (["i", "em", "b", "strong", "sup", "q", "p"].includes(node.type)) return `<${node.type}>${inside}</${node.type}>`
    return inside
  }
  /* A part of the page, in the words only: its children, or nothing. */
  return inside
}

/** Every question a piece of evidence asks, in order. */
function questionsOf(node: ReactNode, data: ArticleData, out: Array<string>): void {
  Children.forEach(node, (child) => {
    if (!isValidElement(child)) return
    const props = propsOf(child)
    const query = props["query"]
    if (typeof query === "string") {
      const question = data.queries[query]
      if (question !== undefined) {
        const rows = question.rows.length === 0 ? "no rows" : `${question.rows.length} row${question.rows.length === 1 ? "" : "s"}`
        out.push(`<span class="q">${esc(question.question)} · ${rows}</span>`)
      }
    }
    questionsOf(props.children, data, out)
  })
}

export function renderText(chapters: readonly Chapter[], data: ArticleData, title: string): string {
  const entries = read(chapters)
  const at = numbers(entries)
  const chaptersHtml = entries.map((entry) => {
    const evidence = entry.evidence.map((tab) => {
      const asked: Array<string> = []
      questionsOf(tab.body, data, asked)
      return `<div class="evidence" id="e${tab.number}"><span class="id">[${tab.number}]</span><b>${esc(tab.label)}</b>${asked.length === 0 ? "" : ` ${asked.join(" ")}`}</div>`
    }).join("\n")
    return [
      `<section class="chapter" id="${esc(`ch-${entry.number}`)}">`,
      `<p class="kicker">${String(entry.number).padStart(2, "0")} · ${esc(entry.kicker)}</p>`,
      `<h2>${esc(entry.title)}</h2>`,
      `<div class="prose">${proseOf(entry.prose, at)}</div>`,
      evidence.length === 0 ? "" : `<h3>The evidence</h3>\n${evidence}`,
      `</section>`,
    ].filter(Boolean).join("\n")
  }).join("\n")

  const sources = data.attribution.map((one) => `<li>${esc(one.dataset)} — ${esc(one.licence)}</li>`).join("")

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} · text edition</title>
<style>
:root{--paper:#f5efe3;--ink:#211e18;--red:#a6321e;--rule:#bfb6a5}
body{margin:4rem auto;padding:0 6%;max-width:66ch;background:var(--paper);color:var(--ink);font:400 1.22rem/1.55 Newsreader,Georgia,serif}
a{color:var(--red)}
h1,h2,h3{font-family:"Instrument Serif",Georgia,serif;font-weight:400;line-height:1.1}
h1{font-size:3.2rem;letter-spacing:-.03em}
h2{font-size:2.4rem;margin-top:2.2em}
h3{font-size:1.1rem;margin:1.6em 0 .4em;font-family:Newsreader,Georgia,serif;color:#534d43}
.masthead{font:500 .82rem/1.4 "Geist Sans",Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase}
.kicker{font:550 .8rem/1.4 "Geist Sans",Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--red);margin:2.4em 0 0}
.prose{font-size:1.18rem;line-height:1.6}
.prose p{margin:0 0 .7em}
.ev{font:550 .62em/0 "Geist Sans",Arial,sans-serif;color:var(--red);margin-left:2px}
.evidence{font:400 .88rem/1.5 "Geist Sans",Arial,sans-serif;color:#534e44;padding:9px 0;border-bottom:1px solid #201d172d}
.evidence .id{color:var(--red);font-weight:550;margin-right:8px}
.evidence .q{display:block;color:#7a7264;font-size:.82rem;margin-top:2px}
footer{margin-top:4rem;padding-top:1.5rem;border-top:1px solid var(--rule);font-size:.9rem;color:#534e44}
</style>
</head>
<body>
<p class="masthead"><a href="./">Kolofon</a> · Text edition</p>
<h1>${esc(title)}</h1>
<p>This is the same article as the interactive page, without the drawings. Each chapter's evidence follows it, one line a tab; a reference in the words links to the line.</p>
${chaptersHtml}
<footer>
<h2>Sources &amp; notes</h2>
<ul>${sources}</ul>
<p>Store digest · ${esc(data.digest)} · ${data.counts.records} records</p>
</footer>
</body>
</html>
`
}
