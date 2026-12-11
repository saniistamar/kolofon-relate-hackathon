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

import { readFileSync, readdirSync, statSync, existsSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { spawnSync } from "node:child_process"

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

/* bl_field.csv, parsed with its quoted multi-line values: a Map from
   "record\0field" to the field's byte value. */
let blFields = null
function fieldTable(source) {
  if (!/^British Library/.test(source)) return null
  if (blFields) return blFields
  blFields = new Map()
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
    if (r.length >= 3 && r[0] && r[1]) blFields.set(`${r[0]}\u0000${r[1]}`, r[2] ?? "")
  }
  return blFields
}

function tableValue(record, field) {
  const table = fieldTable("British Library")
  if (!table) return null
  const value = table.get(`${record}\u0000${field}`)
  return value === undefined ? null : value
}

/* F2 stopgap: the store's own names, read once through relate. The
   bake carries the authoritative check; this one holds the fixture to
   the store that exists. Every comparison is by code points. */
let storeIndexCache = null
function storeIndex() {
  if (storeIndexCache) return storeIndexCache
  const index = { names: new Set(), datasets: new Set(), tables: new Set(), relations: new Set() }
  storeIndexCache = index
  const storeFile = join(clone, "kolofon.rl")
  if (!existsSync(storeFile)) {
    failures.push("the store kolofon.rl is missing; the byte checks against the store cannot run")
    return index
  }
  const run = (statement) => {
    const r = spawnSync("relate", ["query", statement, "-d", storeFile, "--jsonl", "--max-rows", "0"], {
      encoding: "utf8",
      maxBuffer: 1024 * 1024 * 128,
    })
    if (r.status !== 0) {
      failures.push(`relate could not read the store: ${(r.stderr.split("\n")[0] ?? "").slice(0, 140)}`)
      return []
    }
    return r.stdout
      .split("\n")
      .filter((l) => l.trim().startsWith("{"))
      .map((l) => JSON.parse(l))
  }
  for (const row of run("MATCH (n:Name) RETURN DISTINCT n.name AS name")) index.names.add(row.name)
  for (const row of run("MATCH (d:Dataset) RETURN d.name AS name")) index.datasets.add(row.name)
  for (const row of run("MATCH (t:Table) RETURN t.name AS name")) index.tables.add(row.name)
  for (const row of run("MATCH ()-[e]->() RETURN DISTINCT type(e) AS type")) index.relations.add(row.type)
  return index
}

const shelfmarkPattern = /^(Add\.? ?MS|Or \d|MSS |IO |Q\d{3,})/

for (const id of fileActs.keys()) {
  if (!bakedIds.has(id)) failures.push(`acts.json does not cover ${id} (content/prose carries it)`)
}
for (const id of bakedIds) {
  if (!fileActs.has(id)) failures.push(`content/prose/ carries no act-*.md for ${id} (acts.json does)`)
}

for (const act of acts.acts ?? []) {
  if (!act.movement || act.movement.trim().length === 0) failures.push(`${act.id}: the act carries no movement`)
  if (!act.title || act.title.trim().length === 0) failures.push(`${act.id}: the act carries no title`)

  /* Surface note (c): the movement and the title cannot drift between
     acts.json and the prose file's front matter. */
  const doc = fileActs.get(act.id)
  if (doc) {
    if (act.movement !== doc.fields.get("movement")) {
      failures.push(`${act.id}: acts.json's movement differs from the prose file's front matter`)
    }
    if (act.title !== doc.fields.get("title")) {
      failures.push(`${act.id}: acts.json's title differs from the prose file's front matter`)
    }
  }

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

    /* F2 stopgap: what the panel prints must be a string the store holds.
       A cell joined with " · " is a display join of several values, not
       one claimed Name, so it is not held to the single-string check. */
    const names = storeIndex().names
    for (const row of q.result?.rows ?? []) {
      const label = row[0]
      for (const cell of row.slice(1)) {
        if (typeof cell !== "string") continue
        if (cell.includes(" · ")) continue
        if (shelfmarkPattern.test(cell) && !names.has(cell)) {
          failures.push(`${act.id}/${q.id}: the row prints "${cell}", which is no Name in the store`)
        }
        if ((label === "Title" || label === "Text") && !names.has(cell)) {
          failures.push(`${act.id}/${q.id}: the ${label} row prints "${cell}", which is no Name in the store`)
        }
      }
    }
    if (q.quote) {
      if (!names.has(q.quote.record)) {
        failures.push(`${act.id}/${q.id}: the quotation's record "${q.quote.record}" is no Name in the store`)
      }
      const value = tableValue(q.quote.record, q.quote.field)
      if (value !== null) {
        /* the panel may mark an excerpt with ellipses; the text between
           them is what must occur verbatim in the field */
        const quoted = q.quote.text.replace(/^… /, "").replace(/ …$/, "")
        if (!value.includes(quoted)) {
          failures.push(`${act.id}/${q.id}: the quoted text occurs verbatim nowhere in ${q.quote.record}'s ${q.quote.field}`)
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
        .replace(/\r\n/g, "\n")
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

/* F4: the plate's claims are held to the store, too. */
if (acts.plate) {
  const names = storeIndex().names
  if (!names.has(acts.plate.record)) {
    failures.push(`plate: the record "${acts.plate.record}" is no Name in the store`)
  }
  if (tableValue(acts.plate.record, acts.plate.source) === null) {
    failures.push(`plate: the source field "${acts.plate.source}" is no field of ${acts.plate.record} in the dataset's table`)
  }
}

/* F2: the reveal's walks step through nodes and relation types the
   store actually holds. */
for (const p of acts.reveal?.paths ?? []) {
  const index = storeIndex()
  for (const step of p.path ?? []) {
    const at = step.indexOf(" · ")
    if (at > 0) {
      const label = step.slice(0, at)
      const value = step.slice(at + 3)
      if (label === "Dataset") {
        if (!index.datasets.has(value)) failures.push(`reveal/${p.id}: the walk steps to Dataset "${value}", which the store does not hold`)
      } else if (label === "Table") {
        if (!index.tables.has(value)) failures.push(`reveal/${p.id}: the walk steps to Table "${value}", which the store does not hold`)
      } else if (label === "Record" || label === "Name") {
        if (!index.names.has(value)) failures.push(`reveal/${p.id}: the walk steps to ${label} "${value}", which the store does not hold`)
      } else {
        failures.push(`reveal/${p.id}: the walk steps under the label "${label}", which the store does not hold`)
      }
    } else if (!index.relations.has(step)) {
      failures.push(`reveal/${p.id}: the walk crosses "${step}", which is no relation type in the store`)
    }
  }
}

if (failures.length > 0) {
  for (const f of failures) console.error("lint: " + f)
  console.error(`lint: ${failures.length} failure${failures.length === 1 ? "" : "s"}`)
  process.exit(1)
}
console.log("lint: the page's numbers come from the data, the prose lives in the files, the threads hold, the empties carry reasons")
