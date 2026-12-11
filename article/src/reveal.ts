/* The reveal: after the coda, one scene shows the walk — the questions
   in the order they were asked, and the paths of five of them, drawn
   in the ink and vermilion of the page. The prose comes from the bake. */

import type { ActsData } from "./types"
import { el } from "./shapes"
import { fillParagraph } from "./prose"

export function initReveal(walk: HTMLElement, data: ActsData): void {
  const afterword = data.prose?.afterword ?? { movement: "Afterword", title: "The walk", paragraphs: [] }
  const section = el("section", "reveal")
  section.id = "reveal"

  const kicker = el("p", "movement")
  kicker.textContent = afterword.movement
  section.append(kicker)
  const h2 = el("h2", undefined, afterword.title)
  section.append(h2)
  for (const p of afterword.paragraphs) {
    const node = el("p", "prose-p")
    fillParagraph(node, p)
    section.append(node)
  }

  /* The transcript: the questions in the order they were asked. */
  const transcript = el("div", "transcript")
  data.reveal.questions.forEach((q, i) => {
    const row = el("div", "transcript-row")
    const num = el("span", "num")
    num.textContent = String(i + 1).padStart(2, "0")
    const main = el("span", "q")
    main.textContent = q.question
    const answer = el("span", "a")
    answer.textContent = q.answer ?? ""
    row.append(num, main, answer)
    transcript.append(row)
  })
  section.append(transcript)

  /* The paths of five of them, drawn as walks. */
  const paths = el("div", "paths")
  for (const path of data.reveal.paths.slice(0, 5)) {
    const row = el("div", "path")
    if (path.note) row.append(el("span", "path-note", path.note))
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg")
    svg.setAttribute("class", "path-line")
    svg.setAttribute("aria-hidden", "true")
    svg.setAttribute("preserveAspectRatio", "none")
    svg.setAttribute("viewBox", `0 0 100 ${Math.max(2, path.path.length * 10)}`)
    const line = document.createElementNS("http://www.w3.org/2000/svg", "path")
    const pts = path.path.map((_, i) => `${(i + 0.5) * (100 / path.path.length)},${i * 10 + 5}`)
    line.setAttribute("d", `M${pts.join(" L")}`)
    svg.append(line)
    row.append(svg)
    const steps = el("div", "path-steps")
    for (const step of path.path) steps.append(el("span", "path-step", step))
    row.append(steps)
    paths.append(row)
  }
  section.append(paths)

  walk.append(section)
}
