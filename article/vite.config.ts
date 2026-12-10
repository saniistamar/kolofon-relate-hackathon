import { defineConfig, type Plugin } from "vite"
import { readFileSync, readdirSync, existsSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))

/* ------------------------------------------------------------------ */
/* The licence of every font family, carried into the build.          */
/* ------------------------------------------------------------------ */

function fontLicences(): Plugin {
  const families = [
    "@fontsource/instrument-serif",
    "@fontsource/newsreader",
    "@fontsource/geist-sans",
  ]
  const name = "kolofon-font-licences"
  return {
    name,
    apply: "build",
    generateBundle() {
      const parts: string[] = [
        "The typefaces of this page, with their licences.",
        "All three families are pinned to exact versions in package.json",
        "and distributed under the SIL Open Font License, Version 1.1.",
        "",
      ]
      for (const family of families) {
        parts.push("— ".repeat(0) + family)
        const dir = join(here, "node_modules", family)
        let body: string | null = null
        for (const file of ["LICENSE", "LICENSE.txt", "OFL.txt", "OFL.md"]) {
          const candidate = join(dir, file)
          if (existsSync(candidate)) {
            body = readFileSync(candidate, "utf8").trim()
            break
          }
        }
        parts.push(body ?? "Licence file not found beside the package; see its entry on the registry.")
        parts.push("")
      }
      this.emitFile({
        type: "asset",
        fileName: "fonts/LICENCES.txt",
        source: parts.join("\n"),
      })
    },
  }
}

/* ------------------------------------------------------------------ */
/* The text edition: one static page, no JavaScript, built from the   */
/* same prose and the same acts the page reads.                       */
/* ------------------------------------------------------------------ */

interface Doc {
  fields: Map<string, string>
  paragraphs: string[]
}

function parseDoc(source: string): Doc {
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
    .filter(Boolean)
  return { fields, paragraphs }
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

/* Inline markup for the text edition: **strong**, *em*, [text](url). */
function inlineHtml(raw: string): string {
  let out = esc(raw)
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>")
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" rel="noreferrer">$1</a>')
  return out
}

function textEdition(): Plugin {
  const name = "kolofon-text-edition"
  const proseDir = join(here, "content", "prose")

  function build(): string {
    const files = readdirSync(proseDir)
      .filter((f) => f.endsWith(".md"))
      .sort()
    const acts = JSON.parse(readFileSync(join(here, "data", "acts.json"), "utf8")) as {
      digest?: string
      fixture?: boolean
      attribution?: { dataset: string; licence: string }[]
      acts?: { id: string; movement: string; title: string; queries?: { id: string; question: string; source?: string; note?: string; empty?: string; rows?: number }[] }[]
    }
    const pages: { doc: Doc; file: string }[] = files.map((file) => ({
      file,
      doc: parseDoc(readFileSync(join(proseDir, file), "utf8")),
    }))
    const actDocs = pages.filter((p) => /^act-\d+\.md$/.test(p.file))
    const afterword = pages.find((p) => p.file === "afterword.md")?.doc

    const row = (q: { id: string; question: string; source?: string; note?: string; empty?: string; rows?: number }) => {
      const where = q.rows === 0 ? "no rows — " + (q.empty ?? "no reason recorded") : `${q.rows ?? 0} row${q.rows === 1 ? "" : "s"}`
      const note = q.note ? `<p class="panel-note">The evidence does not establish: ${esc(q.note)}</p>` : ""
      const empty = q.rows === 0 ? "" : note
      return `<div class="panel-line"><span class="panel-id">${esc(q.id)}</span> ${esc(q.question)} · ${esc(where)} · ${esc(q.source ?? "no source recorded")}${empty}</div>`
    }

    const sections = actDocs
      .map((p) => {
        const id = p.doc.fields.get("id") ?? p.file.replace(/\.md$/, "")
        const movement = p.doc.fields.get("movement") ?? ""
        const title = p.doc.fields.get("title") ?? id
        const baked = acts.acts?.find((a) => a.id === id)
        const panels = baked?.queries ?? []
        return [
          `<section class="tex-act" id="${esc(id)}">`,
          `<p class="tex-movement">${esc(movement)}</p>`,
          `<h2>${esc(title)}</h2>`,
          p.doc.paragraphs.map((para) => `<p>${inlineHtml(para)}</p>`).join("\n"),
          panels.length
            ? `<h3>The evidence of this act</h3>` + panels.map(row).join("\n")
            : "",
          `</section>`,
        ].filter(Boolean).join("\n")
      })
      .join("\n")

    const reveal = afterword
      ? [
          `<section class="tex-act" id="afterword">`,
          `<p class="tex-movement">${esc(afterword.fields.get("movement") ?? "")}</p>`,
          `<h2>${esc(afterword.fields.get("title") ?? "Afterword")}</h2>`,
          afterword.paragraphs.map((para) => `<p>${inlineHtml(para)}</p>`).join("\n"),
          (acts.acts ?? [])
            .map((a) =>
              (a.queries ?? [])
                .map((q) => `<div class="panel-line"><span class="panel-id">${esc(q.id)}</span> ${esc(q.question)} · ${esc(q.rows === 0 ? "no rows" : `${q.rows ?? 0} rows`)} · ${esc(q.source ?? "")}</div>`)
                .join("\n"),
            )
            .join("\n"),
          `</section>`,
        ].join("\n")
      : ""

    const attribution = (acts.attribution ?? [])
      .map((a) => `<li>${esc(a.dataset)} — ${esc(a.licence)}</li>`)
      .join("\n")

    return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(acts.fixture ? "Kolofon · Where the Books Went · text edition (fixture data)" : "Kolofon · Where the Books Went · text edition")}</title>
<style>
:root{--paper:#f5efe3;--ink:#211e18;--red:#a6321e;--rule:#bfb6a5}
body{margin:4rem auto;padding:0 6%;max-width:66ch;background:var(--paper);color:var(--ink);font:400 1.22rem/1.55 'Newsreader',Georgia,serif}
a{color:var(--red)}
h1,h2,h3{font-family:'Instrument Serif',Georgia,serif;font-weight:400;line-height:1.1}
h1{font-size:3.2rem;letter-spacing:-.03em}
h2{font-size:2.4rem;margin-top:2.2em}
h3{font-size:1.3rem;margin-top:1.6em}
.masthead{font:500 .82rem/1.4 'Geist Sans',Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase}
.tex-movement{font:500 .82rem/1.4 'Geist Sans',Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;color:var(--red);margin:2.4em 0 0}
.panel-line{font:400 .88rem/1.5 'Geist Sans',Arial,sans-serif;color:#534e44;padding:10px 0;border-bottom:1px solid #201d172d}
.panel-id{color:var(--red);font-weight:550}
.panel-note{margin:.5em 0 0;font-size:.85rem}
footer{margin-top:4rem;padding-top:1.5rem;border-top:1px solid var(--rule)}
footer p{font-size:.95rem}
li{margin:.2em 0}
.provisional{font:400 .9rem/1.5 'Geist Sans',Arial,sans-serif;color:#534e44}
</style>
<p class="masthead"><a href="./">Kolofon</a> · Text edition</p>
<h1>Where the Books Went</h1>
<p class="provisional">The prose on this page is provisional: written by the siege, marked for the morning's refinement. Every count below is read from the same baked data the interactive page reads.</p>
${sections}
${reveal}
<footer>
<h2>Sources &amp; notes</h2>
<ul>${attribution}</ul>
<p>Store digest · ${esc(acts.digest ?? "unknown")}${acts.fixture ? " · fixture data, not the store" : ""}</p>
</footer>
</html>`
  }

  return {
    name,
    apply: "build",
    generateBundle() {
      this.emitFile({ type: "asset", fileName: "read.html", source: build() })
    },
  }
}

/* ------------------------------------------------------------------ */
/* The favicon: drawn in the build, as the plate is drawn in the page. */
/* ------------------------------------------------------------------ */

function favicon(): Plugin {
  const name = "kolofon-favicon"
  const size = 32
  const ink: [number, number, number] = [0x18, 0x1e, 0x21]
  const red: [number, number, number] = [0x1e, 0x32, 0xa6]
  const paper: [number, number, number] = [0xe3, 0xef, 0xf5]
  function pixels(): Uint8Array {
    const data = new Uint8Array(size * size * 4)
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dx = x - (size - 1) / 2
        const dy = y - (size - 1) / 2
        const d = Math.sqrt(dx * dx + dy * dy)
        let rgb = paper
        if (Math.abs(d - 10) <= 1.4) rgb = ink
        else if (Math.abs(d - 6.5) <= 1.0) rgb = red
        else if (d <= 2.6) rgb = red
        const at = (y * size + x) * 4
        data[at] = rgb[2]
        data[at + 1] = rgb[1]
        data[at + 2] = rgb[0]
        data[at + 3] = 255
      }
    }
    return data
  }
  function ico(): Buffer {
    const header = Buffer.alloc(6)
    header.writeUInt16LE(0, 0)
    header.writeUInt16LE(1, 2)
    header.writeUInt16LE(1, 4)
    const entry = Buffer.alloc(16)
    entry.writeUInt8(size, 0)
    entry.writeUInt8(size, 1)
    entry.writeUInt8(0, 2)
    entry.writeUInt8(0, 3)
    entry.writeUInt16LE(1, 4)
    entry.writeUInt16LE(32, 6)
    const info = Buffer.alloc(40)
    info.writeUInt32LE(40, 0)
    info.writeInt32LE(size, 4)
    info.writeInt32LE(size * 2, 8)
    info.writeUInt16LE(1, 12)
    info.writeUInt16LE(32, 14)
    info.writeUInt32LE(0, 16)
    info.writeUInt32LE(size * size * 4, 20)
    const maskRow = Math.ceil(size / 32) * 4
    const mask = Buffer.alloc(maskRow * size)
    const xor = pixels()
    const bytes = header.length + entry.length + info.length + xor.length + mask.length
    entry.writeUInt32LE(info.length + xor.length + mask.length, 8)
    entry.writeUInt32LE(header.length + entry.length, 12)
    return Buffer.concat([header, entry, info, Buffer.from(xor), mask], bytes)
  }
  return { name, apply: "build", generateBundle() {
    this.emitFile({ type: "asset", fileName: "favicon.ico", source: ico() })
  } }
}

export default defineConfig({
  plugins: [fontLicences(), textEdition(), favicon()],
  build: {
    target: "es2022",
    assetsInlineLimit: 0,
  },
})
