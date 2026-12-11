/**
 * The check command: one line per law, the twelve laws of kolofon/004
 * D9, as the pure functions of src/domain/laws.ts decide them. The
 * command gathers the store's rows, counts and texts once, hands each
 * law its inputs, and exits 0 when every law holds.
 *
 * The check audits the artifacts on disk; it never re-runs the
 * projection. A missing input is a finding that names what is missing
 * and fails the check — never a vacuous pass and never a crash: a law
 * that cannot see its input has not held.
 */
import { Command } from "effect/cli"
import { Console, Effect, FileSystem, Option, Path } from "effect"
import { createHash } from "node:crypto"
import type { PlatformError } from "effect/PlatformError"
import { cmpStr, parseJson, type Json } from "../domain/json.ts"
import { ontologyFromJson, parseOntology, type ParsedOntology } from "../domain/ontology.ts"
import { PATTERN_INPUTS } from "../domain/interpretation.ts"
import { DECLARED_HEURISTICS } from "../domain/resolution/run.ts"
import { DECLARED as DECLARED_ABBREVIATIONS, declareNotation } from "../domain/resolution/notation.ts"
import {
  articleFindings,
  countsAgree,
  digestFindings,
  duplicateNameFindings,
  heuristicLintFindings,
  identifiersByDataset,
  interpretationInputFindings,
  labelCountsStable,
  leadFindings,
  manifestAgreementFindings,
  mentionPlaceFindings,
  modelPageFindings,
  ontologyAgreementFindings,
  reportLeadCounts,
  rowModelFindings,
  secretFindings,
  silentShortfallFindings,
  traceFindings,
  type ArticleAnswer,
  type PlaceMention,
  type QueryResult,
  type StoreNode,
  type StoreRel
} from "../domain/laws.ts"
import { KolofonPaths } from "../platform/paths.ts"
import { Relate, RelateError } from "../platform/relate.ts"
import { parseCsvRows } from "../platform/csv.ts"
import { parseSchema } from "../domain/schema.ts"
import { loadManifest, loadSchema, loadTables } from "./loaders.ts"
import { digestOf, storeCount, storeGroupCounts } from "./store-queries.ts"

const objectAt = (
  v: Json | undefined,
  key: string
): Record<string, number> | undefined => {
  if (v === undefined || typeof v !== "object" || Array.isArray(v)) return undefined
  const child = (v as Record<string, Json>)[key]
  if (child === undefined || typeof child !== "object" || Array.isArray(child)) {
    return undefined
  }
  const out: Record<string, number> = {}
  for (const [k, x] of Object.entries(child as Record<string, Json>)) {
    out[k] = typeof x === "number" ? x : Number(x)
  }
  return out
}

// the ontology document, parsed once for the check
const parseOntologyDoc = (): Effect.Effect<
  ParsedOntology,
  RelateError | PlatformError,
  FileSystem.FileSystem | KolofonPaths
> =>
  Effect.gen(function*() {
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const bytes = yield* fs.readFile(paths.ontology)
    const { parsed, failures } = parseOntology(new TextDecoder().decode(bytes))
    if (parsed === undefined || failures.length > 0) {
      for (const f of failures) yield* Console.error(`FAIL: ${f}`)
      return yield* new RelateError({
        message: `${paths.ontology} refused: ${failures.length} failures`
      })
    }
    return parsed
  })

export const checkCommand = Command.make("check", {}, () =>
  Effect.gen(function*() {
    const relate = yield* Relate
    yield* relate.assertVersion
    const fs = yield* FileSystem.FileSystem
    const paths = yield* KolofonPaths
    const path = yield* Path.Path

    let failed = 0
    // The command prints what the laws return, whole: the laws cap
    // their own lines and carry the true remainder, so the counts the
    // check prints are the true counts.
    const law = (
      name: string,
      findings: ReadonlyArray<string>
    ): Effect.Effect<void> =>
      Effect.gen(function*() {
        yield* Console.log(name)
        for (const f of findings) yield* Console.log(`  - ${f}`)
        failed += findings.length
      })

    // --- the store, read once: the digest's own rows, parsed
    const d = yield* digestOf(relate, paths.store)
    const nodes: Array<StoreNode> = []
    for (const line of d.nodeLines) {
      const row = parseJson(line)
      if (row === null || typeof row !== "object" || Array.isArray(row)) continue
      const o = row as Record<string, Json>
      nodes.push({
        label: typeof o["l"] === "string" ? o["l"] : "",
        name: typeof o["name"] === "string" ? o["name"] : "",
        props: (typeof o["p"] === "object" && o["p"] !== null && !Array.isArray(o["p"])
          ? o["p"]
          : {}) as Record<string, Json>
      })
    }
    const rels: Array<StoreRel> = []
    for (const line of d.relLines) {
      const row = parseJson(line)
      if (row === null || typeof row !== "object" || Array.isArray(row)) continue
      const o = row as Record<string, Json>
      rels.push({
        fromLabel: typeof o["al"] === "string" ? o["al"] : "",
        from: typeof o["an"] === "string" ? o["an"] : "",
        type: typeof o["t"] === "string" ? o["t"] : "",
        toLabel: typeof o["bl"] === "string" ? o["bl"] : "",
        to: typeof o["bn"] === "string" ? o["bn"] : "",
        props: (typeof o["p"] === "object" && o["p"] !== null && !Array.isArray(o["p"])
          ? o["p"]
          : {}) as Record<string, Json>
      })
    }

    // --- the counts the store answers for itself (laws 5, 8 and 11)
    const nodeCount = yield* storeCount(relate, paths.store, "MATCH (n) RETURN count(n) AS c")
    const relCount = yield* storeCount(relate, paths.store, "MATCH ()-[r]->() RETURN count(r) AS c")
    const labelCounts = yield* storeGroupCounts(
      relate, paths.store, "MATCH (n) RETURN labels(n)[0] AS k, count(n) AS c"
    )
    const typeCounts = yield* storeGroupCounts(
      relate, paths.store, "MATCH ()-[r]->() RETURN type(r) AS k, count(r) AS c"
    )
    const heuristicCounts = yield* storeGroupCounts(
      relate, paths.store,
      "MATCH ()-[r]->() WHERE r.heuristic IS NOT NULL RETURN r.heuristic AS k, count(r) AS c"
    )

    // --- the declared model, and the document the store holds
    const parsed = yield* parseOntologyDoc()
    const doc = parsed.doc
    const heldRaw = yield* relate.ontologyEnvelope(
      paths.store,
      "CALL db.ontology.get('json') YIELD ontology RETURN ontology"
    )
    const heldText = heldRaw.rows[0]?.["ontology"]
    const held = typeof heldText === "string"
      ? ontologyFromJson(parseJson(heldText) ?? null).doc
      : undefined

    // the relations each law reads, from the model's own declarations:
    // layer 1 is what declares origin and field; a lead is what
    // declares heuristic
    const layer1Types = new Set(
      Object.values(doc.relationships)
        .filter((r) => r.properties["origin"] !== undefined && r.properties["field"] !== undefined)
        .map((r) => r.type)
    )
    const leadTypes = new Set(
      Object.values(doc.relationships)
        .filter((r) => r.properties["heuristic"] !== undefined)
        .map((r) => r.type)
    )

    // --- the joins laws 1 to 3 read, out of the store's rows
    const mentionString = new Map<string, string>()
    const mentionRecord = new Map<string, string>()
    for (const r of rels) {
      if (r.type === "HAS_STRING" && r.fromLabel === "Mention") mentionString.set(r.from, r.to)
      else if (r.type === "MENTIONS" && r.fromLabel === "Record" && r.toLabel === "Mention") {
        mentionRecord.set(r.to, r.from)
      }
    }
    const mentionField = new Map<string, string>()
    for (const n of nodes) {
      if (n.label !== "Mention") continue
      mentionField.set(n.name, typeof n.props["field"] === "string" ? n.props["field"] : "")
    }

    // --- the field text behind the records (law 2)
    const tables = yield* loadTables
    const normManifest = yield* loadManifest
    const blByRef = new Map(tables.bl_record.map((r) => [(r["reference"] ?? "").trim(), r]))
    const dsByMsid = new Map(tables.dreamsea_detail.map((r) => [(r["msid"] ?? "").trim(), r]))
    const fieldTextOf = (record: string, field: string): string | undefined => {
      const sep = record.indexOf(":")
      if (sep < 0) return undefined
      const dataset = record.slice(0, sep)
      const key = record.slice(sep + 1)
      const row = dataset === "british-library"
        ? blByRef.get(key)
        : dataset === "dreamsea" ? dsByMsid.get(key) : undefined
      return row === undefined ? undefined : (row[field] ?? "")
    }

    // --- the mentions law 2 reads, joined out of the store's rows
    const placeMentions: Array<PlaceMention> = []
    for (const n of nodes) {
      if (n.label !== "Mention") continue
      const s = mentionString.get(n.name)
      const rec = mentionRecord.get(n.name)
      if (s === undefined || rec === undefined) continue // law 1 catches the missing join
      const start = n.props["start"]
      const end = n.props["end"]
      placeMentions.push({
        record: rec,
        field: mentionField.get(n.name) ?? "",
        start: typeof start === "number" ? start : -1,
        end: typeof end === "number" ? end : -1,
        string: s
      })
    }

    // --- the interpretations law 3 reads; the classes of every schema
    // the reads ran under answer for their field and their dataset
    const loaded = yield* loadSchema
    const colophonBytes = yield* fs.readFile(paths.schemaColophonToml).pipe(Effect.option)
    const colophonSchema = Option.isSome(colophonBytes)
      ? parseSchema(new TextDecoder().decode(colophonBytes.value)).schema
      : undefined
    const recordFieldOf = (cls: string): string | undefined =>
      loaded.schema.classes.find((c) => c.name === cls)?.recordField ??
      colophonSchema?.classes.find((c) => c.name === cls)?.recordField
    const datasetOfClass = (cls: string): string | undefined => {
      if (loaded.schema.classes.some((c) => c.name === cls)) return "british-library"
      const meta = colophonSchema?.classes.some((c) => c.name === cls)
        ? colophonSchema.meta
        : undefined
      return meta?.dataset
    }
    const interps = rels
      .filter((r) => r.type === "INTERPRETED_AS")
      .map((r) => ({
        record: mentionRecord.get(r.from) ?? "",
        field: mentionField.get(r.from) ?? "",
        source: typeof r.props["source"] === "string" ? r.props["source"] : ""
      }))

    // --- what the build recorded (laws 5, 8 and 9)
    let storeManifest: Json | undefined
    const manifestFile = `${paths.data}/store-manifest.json`
    if (yield* fs.exists(manifestFile)) {
      storeManifest = parseJson(new TextDecoder().decode(yield* fs.readFile(manifestFile)))
    }
    const manifestObj =
      storeManifest !== null && typeof storeManifest === "object" && !Array.isArray(storeManifest)
        ? (storeManifest as Record<string, Json>)
        : undefined
    const recordedDigest = typeof manifestObj?.["digest"] === "string"
      ? manifestObj?.["digest"] as string | undefined
      : undefined
    let reportParsed: Json | undefined
    const reportFile = `${paths.data}/resolution/report.json`
    if (yield* fs.exists(reportFile)) {
      reportParsed = parseJson(yield* fs.readFileString(reportFile))
    }

    // --- the model page (law 7)
    const page = yield* fs.readFileString(paths.modelDoc).pipe(Effect.option)

    // --- the article's questions and its bake (law 10); a missing input is a finding
    const articleNotes: Array<string> = []
    const onFile: Array<string> = []
    const questionsDir = `${paths.root}/article/queries`
    if (!(yield* fs.exists(questionsDir))) {
      articleNotes.push("article/queries is missing; the article's questions cannot be read")
    } else {
      const questionNames = (yield* fs.readDirectory(questionsDir))
        .filter((name) => name.endsWith(".cypher"))
        .sort(cmpStr)
      for (const name of questionNames) {
        const text = yield* fs.readFileString(path.join(questionsDir, name))
        const id = /^\/\/\s*id:\s*(.+)$/m.exec(text)?.[1]?.trim()
        if (id === undefined || id === "") articleNotes.push(`article/queries/${name} carries no id`)
        else onFile.push(id)
      }
    }
    const answers: Array<ArticleAnswer> = []
    const articleData = `${paths.root}/article/data/article.json`
    if (!(yield* fs.exists(articleData))) {
      articleNotes.push("article/data/article.json is missing; bake the article")
    } else {
      const parsed = JSON.parse(yield* fs.readFileString(articleData)) as {
        queries?: Record<string, { rows?: unknown; empty?: unknown }>
      }
      for (const [id, answer] of Object.entries(parsed.queries ?? {})) {
        const rows = Array.isArray(answer.rows) ? answer.rows.length : 0
        answers.push({ id, rows, ...(typeof answer.empty === "string" ? { reason: answer.empty } : {}) })
      }
    }

    // --- the answers on file (law 11); a missing input is a finding
    const results: Array<QueryResult> = []
    const shortfall: Array<string> = []
    if (!(yield* fs.exists(paths.results))) {
      shortfall.push("queries/results is missing; there are no answers to audit (run kolofon query --all)")
    } else {
      const resultNames = (yield* fs.readDirectory(paths.results))
        .filter((n) => n.endsWith(".json"))
        .sort(cmpStr)
      if (resultNames.length === 0) {
        shortfall.push("queries/results holds no answers; run kolofon query --all")
      }
      for (const n of resultNames) {
        const j = parseJson(yield* fs.readFileString(path.join(paths.results, n)))
        if (j === null || typeof j !== "object" || Array.isArray(j)) continue
        const o = j as Record<string, Json>
        const reason = o["reason"]
        results.push({
          query: n,
          status: typeof o["status"] === "string" ? o["status"] : "",
          rowCount: typeof o["rowCount"] === "number" ? o["rowCount"] : -1,
          ...(typeof reason === "string" && reason.length > 0 ? { reason } : {})
        })
      }
    }

    // --- the tracked files (law 12)
    const git = yield* relate.runCaptured("git", ["-C", paths.root, "ls-files"])
      .pipe(Effect.catch(() => Effect.succeed({ code: -1, stdout: "", stderr: "" })))
    const tracked: Array<{ name: string; text: string }> = []
    for (const name of git.stdout.split("\n")) {
      const file = name.trim()
      if (file.length === 0) continue
      const full = `${paths.root}/${file}`
      const stat = yield* fs.stat(full).pipe(Effect.option)
      if (Option.isNone(stat) || stat.value.size >= 4_000_000) continue
      const bytes = yield* fs.readFile(full).pipe(Effect.option)
      if (Option.isNone(bytes)) continue
      tracked.push({ name: file, text: new TextDecoder().decode(bytes.value) })
    }

    // --- the manifest of the tables (law 12)
    const actualTables: Array<{ file: string; sha256: string; rows: number }> = []
    for (const t of normManifest.tables) {
      const p = `${paths.normalized}/${t.file}`
      if (!(yield* fs.exists(p))) {
        actualTables.push({ file: t.file, sha256: "", rows: -1 })
        continue
      }
      const bytes = yield* fs.readFile(p)
      actualTables.push({
        file: t.file,
        sha256: createHash("sha256").update(bytes).digest("hex"),
        rows: parseCsvRows(new TextDecoder().decode(bytes)).length
      })
    }
    const listedTables = (yield* fs.exists(paths.normalized))
      ? (yield* fs.readDirectory(paths.normalized))
        .filter((f) => f.endsWith(".csv"))
        .sort(cmpStr)
      : []

    // --- the declarations the lint honours: the Terms (the vocabulary
    // the readings and the register write), the notation the datasets
    // declare (from the store's own IDENTIFIED_BY rows), the declared
    // heuristic names, and the model's own vocabulary
    const declared = new Set<string>()
    for (const n of nodes) if (n.label === "Term") declared.add(n.name)
    for (const [ds, ids] of identifiersByDataset(rels)) {
      const notation = declareNotation(ds, ids).notation
      for (const s of [...notation.collectionWords, ...notation.abbreviations]) declared.add(s)
    }
    for (const list of Object.values(DECLARED_ABBREVIATIONS)) {
      for (const a of list) declared.add(a)
    }
    for (const h of DECLARED_HEURISTICS) declared.add(h)
    for (const n of Object.values(doc.nodes)) {
      declared.add(n.label)
      for (const k of Object.keys(n.properties)) declared.add(k)
    }
    for (const r of Object.values(doc.relationships)) {
      declared.add(r.type)
      for (const k of Object.keys(r.properties)) declared.add(k)
    }
    const storeNames = new Set(nodes.filter((n) => n.label === "Name").map((n) => n.name))

    // --- the lint beside the laws; a missing input is a finding
    const lintSources: Array<{ file: string; text: string }> = []
    const resolutionDir = `${paths.root}/src/domain/resolution`
    if (yield* fs.exists(resolutionDir)) {
      const sourceNames = (yield* fs.readDirectory(resolutionDir))
        .filter((n) => n.endsWith(".ts") && !n.endsWith(".test.ts"))
        .sort(cmpStr)
      for (const n of sourceNames) {
        lintSources.push({
          file: `src/domain/resolution/${n}`,
          text: yield* fs.readFileString(path.join(resolutionDir, n))
        })
      }
    }
    const lintFindings = lintSources.length === 0
      ? ["the lint read no heuristics: src/domain/resolution is missing or holds no source files"]
      : heuristicLintFindings(lintSources, storeNames, declared)

    // --- the snapshot law 5 audits the store against
    const snapshot = objectAt(storeManifest, "labels_before_resolution")
    const mergeFindings = snapshot === undefined
      ? ["data/store-manifest.json records no labels_before_resolution snapshot; rerun build"]
      : labelCountsStable(snapshot, labelCounts)

    // --- the twelve laws, one line each
    yield* Console.log(
      "two sit above the laws, and no program checks them: identity is the " +
        "literal, and a read adds no fact the record does not carry"
    )
    yield* law(
      "lint: the heuristics name no string of the store outside the declarations",
      lintFindings
    )
    yield* law(
      "law 1: every statement traces to the dataset",
      traceFindings(nodes, rels, layer1Types, leadTypes)
    )
    yield* law(
      "law 2: a mention's place holds its string",
      mentionPlaceFindings(placeMentions, fieldTextOf)
    )
    yield* law(
      "law 3: an interpretation never leaves its input",
      interpretationInputFindings(interps, recordFieldOf, datasetOfClass, PATTERN_INPUTS)
    )
    yield* law(
      "law 4: no two Names share one string",
      duplicateNameFindings(nodes.filter((n) => n.label === "Name").map((n) => n.name))
    )
    yield* law("law 5: nothing merges", mergeFindings)
    yield* law(
      "law 6: every lead is declared and grounded",
      leadFindings(
        rels
          .filter((r) => leadTypes.has(r.type))
          .map((r) => ({
            type: r.type,
            heuristic: typeof r.props["heuristic"] === "string" ? r.props["heuristic"] : "",
            basis: typeof r.props["basis"] === "string" ? r.props["basis"] : ""
          })),
        leadTypes,
        new Set(DECLARED_HEURISTICS)
      )
    )
    yield* law("law 7: the store agrees with the declared model", [
      ...ontologyAgreementFindings(doc, held),
      ...rowModelFindings(doc, nodes, rels),
      ...modelPageFindings(doc, labelCounts, Option.isSome(page) ? page.value : undefined)
    ])
    yield* law("law 8: the store gives back what the projection wrote", [
      ...countsAgree("label", labelCounts, objectAt(storeManifest, "nodes")),
      ...countsAgree("type", typeCounts, objectAt(storeManifest, "edges")),
      ...countsAgree("heuristic", heuristicCounts, reportLeadCounts(reportParsed))
    ])
    yield* law(
      "law 9: the store equals its recorded digest; two builds, one digest is the gate's to prove",
      digestFindings(recordedDigest, d.hash)
    )
    yield* law("law 10: every question of the article is a question its bake ran", [
      ...articleNotes,
      ...articleFindings(onFile, answers)
    ])
    yield* law("law 11: no result is silently short", [
      ...shortfall,
      ...silentShortfallFindings(d.count, nodeCount, relCount, results)
    ])
    yield* law("law 12: nothing secret, and the manifest agrees", [
      ...secretFindings(tracked),
      ...manifestAgreementFindings(
        normManifest.tables.map((t) => ({
          dataset: t.dataset,
          table: t.table,
          file: t.file,
          sha256: t.sha256,
          rows: t.rows
        })),
        actualTables,
        listedTables
      )
    ])

    yield* Console.log("")
    if (failed > 0) {
      yield* Console.log(`CHECK FAILED: ${failed}`)
      return yield* new RelateError({ message: "check: the laws do not hold" })
    }
    yield* Console.log("CHECK PASSED: every law holds")
  })
).pipe(Command.withDescription("The twelve laws; exit 0 when they hold"))
