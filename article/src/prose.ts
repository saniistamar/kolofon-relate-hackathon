import type { Doc } from "./types"

/* The prose files of article/content/prose/ are marked provisional.
   They carry a small front matter and light inline markup:
   **strong**, *em* and [text](url). Nothing else is supported. */

export function parseDoc(source: string): Doc {
  const text = source
    .replace(/\r\n/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim()
  const fields = new Map<string, string>()
  let body = text
  if (body.startsWith("---")) {
    const end = body.indexOf("---", 3)
    if (end > 0) {
      for (const line of body.slice(3, end).split("\n")) {
        const at = line.indexOf(":")
        if (at > 0) fields.set(line.slice(0, at).trim(), line.slice(at + 1).trim())
      }
      body = body.slice(end + 3)
    }
  }
  const paragraphs = body
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0 && !p.startsWith("<!--"))
  return { fields, paragraphs }
}

/* Split a paragraph into its slots: "data: …" becomes { key: "data" }. */
export function slot(paragraph: string): { key: string; text: string } {
  const at = paragraph.indexOf(":")
  if (at > 0 && paragraph.slice(0, at).match(/^[a-z-]+$/)) {
    return { key: paragraph.slice(0, at), text: paragraph.slice(at + 1).trim() }
  }
  return { key: "", text: paragraph }
}

export function inlineMarkup(paragraph: string): Node[] {
  const nodes: Node[] = []
  let rest = paragraph
  const pattern = /(\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)\s]+)\))/
  while (rest.length > 0) {
    const at = rest.search(pattern)
    if (at < 0) {
      nodes.push(document.createTextNode(rest))
      break
    }
    if (at > 0) nodes.push(document.createTextNode(rest.slice(0, at)))
    const match = rest.match(pattern)
    if (!match) break
    const whole = match[0] ?? ""
    if (match[2] !== undefined) {
      const strong = document.createElement("strong")
      strong.textContent = match[2]
      nodes.push(strong)
    } else if (match[3] !== undefined) {
      const em = document.createElement("em")
      em.textContent = match[3]
      nodes.push(em)
    } else if (match[4] !== undefined && match[5] !== undefined) {
      const a = document.createElement("a")
      a.href = match[5]
      a.rel = "noreferrer"
      a.textContent = match[4]
      nodes.push(a)
    }
    rest = rest.slice(at + whole.length)
  }
  return nodes
}

export function fillParagraph(target: HTMLElement, text: string): void {
  target.replaceChildren(...inlineMarkup(text))
}
