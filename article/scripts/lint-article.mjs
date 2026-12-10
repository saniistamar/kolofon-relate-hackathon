/* The lints of the article build (kolofon/004 step 2.5).
   The build fails on any of these:
   1. a number typed into the page's source where text renders — the
      page's numbers, rows and quotations come from acts.json;
   2. a thread that names a query which returned no rows;
   3. a thread whose pin does not sit on one of its act's sentences;
   4. a zero-row answer that carries no reason.
   The prose files of content/ are the page's content source and carry
   their own provisional mark; the lint does not police prose for
   digits, it polices the page's logic. */

import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const article = join(dirname(fileURLToPath(import.meta.url)), "..")
const failures = []

function walk(dir, exts, out = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    const s = statSync(full)
    if (s.isDirectory()) walk(full, exts, out)
    else if (exts.some((e) => name.endsWith(e))) out.push(full)
    continue
  }
  return out
}

/* --- lint 1: no number renders from the page's source --------------- */

/* A typed evidence number is a bare numeric literal ("129") or a digit
   in the text of an HTML template. Geometry strings ("M 2 25", viewBox
   values) and computed ${} values are layout, not evidence, and pass. */

function stripTemplateExpressions(text) {
  return text.replace(/\$\{[^}]*\}/g, "")
}

const srcFiles = walk(join(article, "src"), [".ts"])
for (const file of srcFiles) {
  const text = readFileSync(file, "utf8")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/[^\n]*/g, "$1")

  for (const literal of text.match(/`(?:\\.|[^`\\])*`/gs) ?? []) {
    const body = literal.slice(1, -1)
    const stripped = stripTemplateExpressions(body)
    if (/^\s*\d[\d.,:/%]*\s*$/.test(stripped) && /\d{2}/.test(stripped)) {
      failures.push(`${file.slice(article.length + 1)}: a number is typed as a bare literal — "${stripped.trim()}"`)
      continue
    }
    if (/<[^>]*>/.test(stripped)) {
      const textOnly = stripped.replace(/<[^>]*>/g, "")
      if (/\d/.test(textOnly)) {
        const snippet = textOnly.trim().slice(0, 60)
        failures.push(`${file.slice(article.length + 1)}: a number renders from source text — "${snippet}"`)
      }
    }
  }

  for (const literal of text.match(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g) ?? []) {
    const stripped = stripTemplateExpressions(literal.slice(1, -1))
    if (/^\s*\d[\d.,:/%]*\s*$/.test(stripped) && /\d{2}/.test(stripped)) {
      failures.push(`${file.slice(article.length + 1)}: a number is typed as a bare literal — "${stripped.trim()}"`)
    }
  }
}

const html = readFileSync(join(article, "index.html"), "utf8").replace(/<!--[\s\S]*?-->/g, "")
const htmlText = html.replace(/<[^>]*>/g, "")
if (/\d/.test(htmlText)) {
  failures.push(`index.html: a number is typed into the page's static text`)
}

/* --- lints 2 to 4: the threads and the empty answers ---------------- */

const acts = JSON.parse(readFileSync(join(article, "data", "acts.json"), "utf8"))
for (const act of acts.acts ?? []) {
  for (const q of act.queries ?? []) {
    if (q.rows === 0 && !q.empty) {
      failures.push(`${act.id}/${q.id}: zero rows, and no reason is recorded`)
    }
  }
  const target = (act.queries ?? []).find((q) => q.id === act.thread?.target)
  if (!target) {
    failures.push(`${act.id}: the thread names no query of this act (${act.thread?.target})`)
  } else if (target.rows === 0) {
    failures.push(`${act.id}: the thread targets a query that returned no rows (${target.id})`)
  }
  const pin = act.thread?.pin ?? ""
  if (pin.length > 0 && !(act.prose ?? []).some((p) => p.includes(pin))) {
    failures.push(`${act.id}: the thread's pin sits on no sentence of this act's prose`)
  }
}

if (failures.length > 0) {
  for (const f of failures) console.error("lint: " + f)
  console.error(`lint: ${failures.length} failure${failures.length === 1 ? "" : "s"}`)
  process.exit(1)
}
console.log("lint: the page's numbers come from the data, the threads hold, the empties carry reasons")
