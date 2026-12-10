/* The shapes the evidence panel draws. Every value comes from the
   baked query; nothing is typed here. */

import type { Query, Result } from "./types"

export function el(tag: string, cls?: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  if (cls) node.className = cls
  if (text !== undefined) node.textContent = text
  return node
}

export function elNS(tag: string, cls?: string): SVGElement {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag)
  if (cls) node.setAttribute("class", cls)
  return node
}

function rowsShape(q: Query): HTMLElement {
  const result = q.result
  const wrap = el("div", "rows-shape")
  const rows = result.rows ?? []
  if (result.head && result.head.length > 0) {
    const table = el("table", "grid")
    const thead = el("thead")
    const headRow = el("tr")
    for (const cell of result.head) headRow.append(el("th", undefined, cell))
    thead.append(headRow)
    const tbody = el("tbody")
    for (const row of rows) {
      const tr = el("tr")
      for (const cell of row) tr.append(el("td", undefined, cell))
      tbody.append(tr)
    }
    table.append(thead, tbody)
    wrap.append(table)
  } else {
    const dl = el("dl")
    for (const row of rows) {
      const [field, value] = row
      const div = el("div")
      div.append(el("dt", undefined, field ?? ""), el("dd", undefined, value ?? ""))
      dl.append(div)
    }
    wrap.append(dl)
  }
  return wrap
}

function barsShape(q: Query): HTMLElement {
  const wrap = el("div", "bars")
  const bars = q.result.bars ?? []
  const max = bars.reduce((m, b) => Math.max(m, b.value), 0)
  for (const bar of bars) {
    const row = el("div")
    if (bar.value === max && max > 0) row.classList.add("lead")
    const label = el("span", undefined, bar.label)
    const track = el("i")
    const fill = el("b")
    fill.style.width = `${max > 0 ? (bar.value / max) * 100 : 0}%`
    track.append(fill)
    const value = el("span", "value")
    value.textContent = String(bar.value)
    row.append(label, track, value)
    wrap.append(row)
  }
  return wrap
}

function dotsShape(q: Query): HTMLElement {
  const of = q.result.of ?? 0
  const hit = q.result.hit ?? 0
  const wrap = el("div", "dots")
  wrap.setAttribute("role", "img")
  wrap.setAttribute("aria-label", q.result.label ?? `${hit} of ${of}`)
  for (let i = 0; i < of; i++) wrap.append(el("b", i < hit ? "hit" : undefined))
  return wrap
}

function pairShape(q: Query): HTMLElement {
  const wrap = el("div", "pairs")
  for (const pair of q.result.pairs ?? []) {
    const box = el("div", "pair")
    const left = el("span")
    left.append(el("strong", undefined, pair.left))
    if (pair.leftSmall) left.append(el("small", undefined, pair.leftSmall))
    const join = el("i", pair.dashed ? "dashed" : undefined, pair.join)
    const right = el("span")
    right.append(el("strong", undefined, pair.right))
    if (pair.rightSmall) right.append(el("small", undefined, pair.rightSmall))
    box.append(left, join, right)
    wrap.append(box)
  }
  return wrap
}

function treeShape(q: Query): HTMLElement {
  const wrap = el("div", "tree")
  const root = el("div")
  root.append(el("span", undefined, q.result.root ?? ""))
  if (q.result.rootSmall) root.append(el("small", undefined, q.result.rootSmall))
  wrap.append(root)
  if (q.result.caption) wrap.append(el("small", "caption", q.result.caption))
  const children = el("div")
  for (const child of q.result.children ?? []) {
    const box = el("span")
    box.append(el("span", undefined, child.name))
    if (child.small) box.append(el("small", undefined, child.small))
    children.append(box)
  }
  wrap.append(children)
  return wrap
}

function chainShape(q: Query): HTMLElement {
  const wrap = el("div", "chain")
  const steps = q.result.steps ?? []
  steps.forEach((step, i) => {
    const box = el("div", "step")
    box.append(el("span", undefined, step.name))
    if (step.small) box.append(el("small", undefined, step.small))
    if (step.kind) box.setAttribute("data-kind", step.kind)
    wrap.append(box)
    if (i < steps.length - 1) wrap.append(el("i", "hop"))
  })
  return wrap
}

function metricShape(q: Query): HTMLElement {
  const wrap = el("div", "metric")
  const numbers = q.numbers ?? []
  const headline = numbers[0]
  if (headline) {
    wrap.append(el("b", undefined, String(headline.value)))
    const small = el("small")
    small.append(...[document.createTextNode(headline.rule)])
    wrap.append(small)
  }
  if (numbers.length > 1) {
    const beside = el("dl", "beside")
    for (const n of numbers.slice(1)) {
      const div = el("div")
      div.append(el("dt", undefined, n.rule), el("dd", undefined, String(n.value)))
      beside.append(div)
    }
    wrap.append(beside)
  }
  return wrap
}

export function shapeNode(q: Query): HTMLElement | null {
  const result: Result = q.result
  switch (q.shape) {
    case "rows":
      return rowsShape(q)
    case "bars":
      return barsShape(q)
    case "dots":
      return dotsShape(q)
    case "pair":
      return pairShape(q)
    case "tree":
      return treeShape(q)
    case "chain":
      return chainShape(q)
    case "metric":
      return metricShape(q)
    case "quote":
      return result.records !== undefined ? el("p", "quote-count", `${result.records} record${result.records === 1 ? "" : "s"} carry the quotation`) : null
    default:
      return null
  }
}

export function emptyNode(q: Query): HTMLElement {
  const wrap = el("div", "empty")
  wrap.append(el("b", undefined, "No rows"))
  if (q.empty) wrap.append(el("p", undefined, q.empty))
  return wrap
}

/* The numbers of a non-metric shape, printed small, each with its rule. */
export function numbersNode(q: Query): HTMLElement | null {
  if (q.shape === "metric") return null
  const numbers = q.numbers ?? []
  if (numbers.length === 0) return null
  const wrap = el("dl", "numbers")
  for (const n of numbers) {
    const div = el("div")
    div.append(el("dt", undefined, n.rule), el("dd", undefined, String(n.value)))
    wrap.append(div)
  }
  return wrap
}
