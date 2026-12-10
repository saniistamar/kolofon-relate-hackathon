/* The lints of the article build (kolofon/004 step 2.5, as amended by
   the fix brief). The build fails on any of these:

   1. a number typed into the page's source where text renders — the
      page's numbers, rows and quotations come from the baked data;
   2. a thread that names a query which returned no rows;
   3. a thread whose pin does not sit on one of its act's sentences —
      the sentences come from the prose files (F2);
   4. a zero-row answer that carries no reason;
   5. (F2) the prose lives once: if acts.json carries prose for an act,
      it must equal the act's file text; the acts of acts.json and the
      act-*.md files must cover one another;
   6. (F1c) every act carries a movement and a title;
   7. (F1b) armed when the bake lands (fixture is not true): every
      query id exists in queries/ and the statement in acts.json
      equals the query file's statement, with its // header comments
      stripped. While the file is marked fixture, every query must
      carry provisional: true instead;
   8. (F3) a source line that states a record count states the query's
      row count;
   9. (F3) a quoted field name is a field of that record in the
      dataset's table (bl_field.csv, where the source names it). The
      bake carries the authoritative check against its tables; this
      guards the article's own data.
*/

import { readFileSync, readdirSync, statSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"

const article = join(dirname(fileURLToPath(import.meta.url)), "..")
const clone = join(article, "..")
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

/* --- a string-aware scanner: comments go, strings stay ------------- */

function stripComments(text) {
  let out = ""
  let state = "normal"
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    const next = text[i + 1]
    if (state === "normal") {
      if (ch === "/" && next === "/") {
        while (i < text.length && text[i] !== "\n") i++
        out += "\n"
        continue
      }
      if (ch === "/" && next === "*") {
        i += 2
        while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++
        i++
        out += " "
        continue
      }
      if (ch === '"' || ch === "'" || ch === "`") {
        state = ch
        out += ch
        continue
      }
      out += ch
      continue
    }
    out += ch
    if (ch === "\\") {
      out += text[i + 1] ?? ""
      i++
      continue
    }
    if (ch === state) {
      state = "normal"
      continue
    }
    /* template expressions keep their own string states */
    if (state === "`" && ch === "$" && next === "{") {
      let depth = 1
      out += "{"
      i += 2
      while (i < text.length && depth > 0) {
        const c = text[i]
        out += c
        if (c === "{") depth++
        if (c === "}") depth--
        if (c === '"' || c === "'" || c === "`") {
          const q = c
          i++
          while (i < text.length) {
            const s = text[i]
            out += s
            if (s === "\\") {
              out += text[i + 1] ?? ""
              i++
              continue
            }
            if (s === q) break
            i++
          }
        }
        i++
      }
      /* the inner while stepped past the closing brace; the outer
         for's own i++ must not eat the character after it */
      i--
      continue
    }
  }
  return out
}

function stripTemplateExpressions(text) {
  return text.replace(/\$\{[^}]*\}/g, "")
}

/* --- lint 1: no number renders from the page's source --------------- */

const srcFiles = walk(join(article, "src"), [".ts"])
for (const file of srcFiles) {
  const text = stripComments(readFileSync(file, "utf8"))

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

/* --- the prose files, parsed as the page parses them ---------------- */

function parseDoc(source) {
  const text = source
    .replace(/\r\n/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "")
    .trim()
  const fields = new Map()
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

const proseDir = join(article, "content", "prose")
const actFiles = readdirSync(proseDir)
  .filter((f) => /^act-\d+\.md$/.test(f))
  .sort()
const fileActs = new Map()
for (const file of actFiles) {
  const doc = parseDoc(readFileSync(join(proseDir, file), "utf8"))
  const id = doc.fields.get("id")
  if (!id) failures.push(`content/prose/${file}: the file's front matter carries no id`)
  else fileActs.set(id, doc)
}

/* --- the baked data ------------------------------------------------- */

const acts = JSON.parse(readFileSync(join(article, "data", "acts.json"), "utf8"))
const isFixture = acts.fixture === true
const bakedIds = new Set((acts.acts ?? []).map((a) => a.id))

/* --- helpers for the data lints ------------------------------------- */

function queryFile(token) {
  for (const name of readdirSync(join(clone, "queries"))) {
    if (name.startsWith(token + "-") && name.endsWith(".cypher")) return join(clone, "queries", name)
  }
  return null
}

/* bl_field.csv, parsed with its quoted multi-line values. */
let blFields = null
function fieldTable(source) {
  if (!/^British Library/.test(source)) return null
  if (blFields) return blFields
  blFields = new Set()
  const text = readFileSync(join(clone, "data", "normalized", "bl_field.csv"), "utf8")
  let row = [""]
  let field = 0
  let inQuotes = false
  const rows = [row]
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          row[field] += '"'
          i++
        } else inQuotes = false
      } else row[field] += ch
      continue
    }
    if (ch === '"') {
      inQuotes = true
      continue
    }
    if (ch === ",") {
      field++
      row[field] = ""
      continue
    }
    if (ch === "\n") {
      row = [""]
      field = 0
      rows.push(row)
      continue
    }
    row[field] += ch
  }
  for (const r of rows) {
    if (r.length >= 2 && r[0] && r[1]) blFields.add(`${r[0]}\u0000${r[1]}`)
  }
  return blFields
}

for (const id of fileActs.keys()) {
  if (!bakedIds.has(id)) failures.push(`acts.json does not cover ${id} (content/prose carries it)`)
}
for (const id of bakedIds) {
  if (!fileActs.has(id)) failures.push(`content/prose/ carries no act-*.md for ${id} (acts.json does)`)
}

for (const act of acts.acts ?? []) {
  if (!act.movement || act.movement.trim().length === 0) failures.push(`${act.id}: the act carries no movement`)
  if (!act.title || act.title.trim().length === 0) failures.push(`${act.id}: the act carries no title`)

  /* F2: if the bake still carries prose, it must equal the file's text. */
  if (act.prose !== undefined) {
    const file = fileActs.get(act.id)
    if (!file) {
      failures.push(`${act.id}: acts.json carries prose but the act has no prose file to equal`)
    } else if (JSON.stringify(act.prose) !== JSON.stringify(file.paragraphs)) {
      failures.push(`${act.id}: acts.json's prose differs from content/prose — the prose lives in the file, once`)
    }
  }

  for (const q of act.queries ?? []) {
    if (q.rows === 0 && !q.empty) {
      failures.push(`${act.id}/${q.id}: zero rows, and no reason is recorded`)
    }
    if (isFixture && q.provisional !== true) {
      failures.push(`${act.id}/${q.id}: the fixture's statement must be marked provisional: true until the bake copies the query file's statement`)
    }
    if (q.source) {
      const at = q.source.match(/·\s*(\d+)\s+records?\.?$/)
      if (at && Number(at[1]) !== q.rows) {
        failures.push(`${act.id}/${q.id}: the source line states ${at[1]} records against ${q.rows} rows`)
      }
    }
    if (q.quote && q.quote.field) {
      const table = fieldTable(q.source ?? "")
      if (table) {
        const key = `${q.quote.record}\u0000${q.quote.field}`
        if (!table.has(key)) {
          failures.push(`${act.id}/${q.id}: the quotation cites field "${q.quote.field}" on ${q.quote.record}, which the dataset's table does not carry`)
        }
      }
    }
  }

  /* F1b, armed when the bake lands. */
  if (!isFixture) {
    for (const q of act.queries ?? []) {
      const token = (q.id.match(/^(?:Q|N)\d+/) ?? [])[0]
      const file = token ? queryFile(token) : null
      if (!file) {
        failures.push(`${act.id}/${q.id}: no query file in queries/ carries this id`)
        continue
      }
      const fileStatement = readFileSync(file, "utf8")
        .split("\n")
        .filter((line) => !line.trim().startsWith("//"))
        .join("\n")
        .trim()
      if (q.statement.trim() !== fileStatement) {
        failures.push(`${act.id}/${q.id}: the statement differs from ${file.slice(clone.length + 1)} — the bake copies the query file's statement`)
      }
    }
  }

  const target = (act.queries ?? []).find((q) => q.id === act.thread?.target)
  if ((act.queries ?? []).length > 0) {
    if (!target) {
      failures.push(`${act.id}: the thread names no query of this act (${act.thread?.target})`)
    } else if (target.rows === 0) {
      failures.push(`${act.id}: the thread targets a query that returned no rows (${target.id})`)
    }
    const pin = act.thread?.pin ?? ""
    if (pin.length > 0) {
      const fileProse = fileActs.get(act.id)?.paragraphs ?? []
      const carried = [...fileProse, ...(act.prose ?? [])]
      if (!carried.some((p) => p.includes(pin))) {
        failures.push(`${act.id}: the thread's pin sits on no sentence of this act's prose`)
      }
    }
  }
}

if (failures.length > 0) {
  for (const f of failures) console.error("lint: " + f)
  console.error(`lint: ${failures.length} failure${failures.length === 1 ? "" : "s"}`)
  process.exit(1)
}
console.log("lint: the page's numbers come from the data, the prose lives in the files, the threads hold, the empties carry reasons")
