/* The evidence panel, in the order the designer put the parts:
   the bar, the choices, the finding, the quotation, the note that
   says what the evidence does not establish, the source, and the
   button that opens the statement. */

import type { Act, Query } from "./types"
import { el, emptyNode, numbersNode, shapeNode } from "./shapes"

export interface Panel {
  root: HTMLElement
  target(): HTMLElement
  active(): Query
}

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export function initPanel(act: Act, actIndex: number, onStatement: (q: Query) => void): Panel {
  const first = act.queries[0]
  if (!first) throw new Error("an act without queries needs no panel")
  const root = el("aside")
  root.setAttribute("aria-label", `Evidence ${pad(actIndex + 1)}`)
  let active: Query = first

  const bar = el("div", "panelBar")
  bar.append(el("span", "target"))
  bar.append(el("span", undefined, `Evidence ${pad(actIndex + 1)}`))
  const qno = el("span", "qno")
  bar.append(qno)
  root.append(bar)

  const options = el("div", "options")
  root.append(options)

  const finding = el("div", "finding")
  finding.setAttribute("aria-live", "polite")
  root.append(finding)

  function renderChoices(): void {
    options.replaceChildren()
    for (const q of act.queries) {
      const button = el("button")
      button.textContent = q.label ?? q.question
      button.title = q.question
      button.setAttribute("aria-pressed", String(q === active))
      button.addEventListener("click", () => {
        if (active === q) return
        active = q
        renderChoices()
        renderFinding()
      })
      options.append(button)
    }
    qno.textContent = `Query ${active.id}`
  }

  function renderFinding(): void {
    finding.replaceChildren()
    finding.append(el("h3", undefined, active.question))
    if (active.rows === 0) {
      finding.append(emptyNode(active))
    } else {
      const shape = shapeNode(active)
      if (shape) finding.append(shape)
      if (active.shape === "quote" && active.quote) {
        const quote = el("blockquote")
        quote.textContent = `“${active.quote.text}”`
        finding.append(quote)
        const traced = el("p", "traced")
        traced.textContent = `${active.quote.record} · ${active.quote.field} · ${active.quote.place}`
        finding.append(traced)
      }
    }
    const numbers = numbersNode(active)
    if (numbers) finding.append(numbers)
    if (active.note) {
      const note = el("p", "note")
      note.textContent = active.note
      finding.append(note)
    }
    /* K06: a reading under 0.50 is named weak in the note. */
    if (typeof active.confidence === "number" && active.confidence < 0.5) {
      const weak = el("p", "note weak")
      weak.textContent = `A reading of ${active.confidence}: under half is weak, and the page names it so.`
      finding.append(weak)
    }
    if (active.source) finding.append(el("div", "source", active.source))
    const inspect = el("button", "inspect")
    const glyph = el("span", "glyph")
    glyph.textContent = "</>"
    glyph.setAttribute("aria-hidden", "true")
    inspect.append(glyph, document.createTextNode("View statement"))
    inspect.addEventListener("click", () => onStatement(active))
    finding.append(inspect)
  }

  renderChoices()
  renderFinding()

  return {
    root,
    target: () => {
      const dot = root.querySelector<HTMLElement>(".target")
      if (!dot) throw new Error("panel lost its target dot")
      return dot
    },
    active: () => active,
  }
}
