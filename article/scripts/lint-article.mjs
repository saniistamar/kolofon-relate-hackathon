/* The lints of the article build. The build fails on any of these:

   1. the content, through its own rules (src/rules.ts): a <Ref> naming no
      evidence, one id on two tabs, an <Evidence> in the words, a part
      naming a question or a record the bake did not run or hold, a
      quotation the record does not carry, a count typed into a Note;
   2. an empty answer that carries no reason;
   3. a question file and the bake disagreeing — the page would print a
      statement the store did not run;
   4. a baked question with no file, or a file with no answer;
   5. no digest in the baked data.

   The rules run on the content's own components, in one bundle, so that
   `node.type === Evidence` means the same function on both sides. */

import { build } from "esbuild"
import { mkdirSync, readFileSync, readdirSync } from "node:fs"
import { dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const here = dirname(fileURLToPath(import.meta.url))
const article = join(here, "..")
const findings = []

/* --- 1. the content, through its own rules -------------------------- */

/* The bundle sits in the article's own cache, not in node_modules: pnpm
   owns that directory and may empty it under it. */
const bundle = join(article, ".cache", "lint", "content.mjs")
mkdirSync(dirname(bundle), { recursive: true })
await build({
  entryPoints: [join(here, "lint-entry.ts")],
  bundle: true,
  platform: "node",
  format: "esm",
  jsx: "automatic",
  external: ["react", "react/jsx-runtime"],
  outfile: bundle,
  logLevel: "silent",
})

const { chapters, review, baked } = await import(pathToFileURL(bundle).href)

if (!Array.isArray(chapters) || chapters.length === 0) {
  findings.push("content/index.ts exports no chapter")
} else {
  const result = review(chapters, baked)
  for (const finding of result.findings) findings.push(`${finding.where}: ${finding.problem}`)
  for (const note of result.notes) console.log(`note: ${note.where}: ${note.problem}`)
}

/* --- 3 and 4. the questions on file, against the bake --------------- */

const questionsDir = join(article, "queries")
const files = readdirSync(questionsDir).filter((name) => name.endsWith(".cypher")).sort()
const onFile = new Set()
for (const name of files) {
  const text = readFileSync(join(questionsDir, name), "utf8").replace(/\r\n/g, "\n")
  const id = /^\/\/\s*id:\s*(.+)$/m.exec(text)?.[1]?.trim() ?? ""
  if (id === "") {
    findings.push(`queries/${name}: the file carries no id`)
    continue
  }
  if (onFile.has(id)) findings.push(`queries/${name}: the id "${id}" is on two files`)
  onFile.add(id)
  const answered = baked.queries?.[id]
  if (answered === undefined) {
    findings.push(`queries/${name}: the bake ran no answer for "${id}"`)
    continue
  }
  const statement = text.split("\n").filter((line) => !line.trim().startsWith("//")).join("\n").trim()
  if (statement !== answered.statement) {
    findings.push(`queries/${name}: the file and the bake disagree; rebake`)
  }
}
for (const id of Object.keys(baked.queries ?? {})) {
  if (!onFile.has(id)) findings.push(`queries: the bake answered "${id}", and no file asks it`)
}

/* --- 2 and 5. the bake's own promises ------------------------------ */

for (const [id, question] of Object.entries(baked.queries ?? {})) {
  if (Array.isArray(question.rows) && question.rows.length === 0 && question.empty === undefined) {
    findings.push(`queries/${id}: the answer is empty and carries no reason`)
  }
}
if (typeof baked.digest !== "string" || baked.digest.length === 0) {
  findings.push("data/article.json: no store digest")
}

/* --- the verdict ---------------------------------------------------- */

if (findings.length > 0) {
  for (const finding of findings) console.error(`FAIL: ${finding}`)
  console.error(`lint: ${findings.length} finding${findings.length === 1 ? "" : "s"}`)
  process.exit(1)
}
console.log(
  `lint: ${chapters.length} chapter${chapters.length === 1 ? "" : "s"}, ` +
  `${Object.keys(baked.queries ?? {}).length} questions, no finding`,
)
