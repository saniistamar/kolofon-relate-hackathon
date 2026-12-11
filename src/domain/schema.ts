/**
 * The schema: the contract for every model read.
 *
 * Loads schema.toml (byte for byte — its sha256 keys the paid cache),
 * refuses every field type but text and a list of text (kolofon/001
 * R10), and carries the two laws of reading: what counts as not
 * stated, and how a state splits into sentences.
 */
import { cmpStr } from "./json.ts"
import { parseToml, strAt, tableAt, type TomlTable } from "./toml.ts"

/** `Anonymous` and empty mean not stated; no edge is made from them. */
export const NOT_STATED: ReadonlySet<string> = new Set([
  "",
  "anonymous",
  "none",
  "n/a",
  "-"
])

/** A state splits into sentences at a terminal followed by a capital. */
export const SENTENCE_RE = /(?<=[.!?)\]])\s+(?=[A-Z('"])/

export const stated = (v: string | undefined | null): boolean =>
  !NOT_STATED.has((v ?? "").trim().toLowerCase())

export const splitSentences = (text: string): Array<string> =>
  (text ?? "")
    .split(SENTENCE_RE)
    .map((p) => p.trim())
    .filter((p) => p.length > 0)

export type FieldKind = "text" | "list"

export interface FieldDef {
  readonly name: string
  readonly type: FieldKind
  /** list fields only: the item type, refused unless text. */
  readonly items: string | undefined
  readonly instructions: string
  /** text fields only, and only when the schema declares one: the
   *  null threshold the endpoint takes with the field. Clairic refuses
   *  the key on a list and wants a number above zero elsewhere. */
  readonly nullThreshold: number | undefined
}

/** Where the text lives and who reads it, when the schema declares it
 *  (schema-colophon.toml). schema.toml declares none: its rows are the
 *  Library's, keyed by shelfmark. */
export interface SchemaMeta {
  readonly dataset: string
  readonly table: string
  readonly key: string
  /** "latin": the round runs over the rows whose text holds Latin
   *  letters only. Empty: every row with text in the field. */
  readonly filter: string
}

export interface ClassDef {
  readonly name: string
  readonly recordField: string
  readonly grain: "sentence" | "record"
  readonly instructions: string
  /** the class's own fields, sorted by name */
  readonly fields: ReadonlyArray<FieldDef>
}

export interface SchemaDef {
  readonly model: string
  /** the classes, sorted by name */
  readonly classes: ReadonlyArray<ClassDef>
  readonly meta: SchemaMeta | undefined
}

export const classNamed = (s: SchemaDef, name: string): ClassDef | undefined =>
  s.classes.find((c) => c.name === name)

export const fieldsOf = (s: SchemaDef, cname: string): ReadonlyArray<FieldDef> =>
  classNamed(s, cname)?.fields ?? []

export const parseSchema = (
  text: string
): { schema: SchemaDef; failures: Array<string> } => {
  const { table, badLine } = parseToml(text)
  const failures: Array<string> = []
  if (badLine !== undefined) {
    failures.push(`schema.toml: unparseable line ${badLine}`)
    return { schema: { model: "", classes: [], meta: undefined }, failures }
  }
  const raw = table as TomlTable
  const modelName = strAt(tableAt(raw, ["model"]) ?? {}, "name") ?? ""
  const classesTable = tableAt(raw, ["classes"]) ?? {}
  const names = Object.keys(classesTable).sort(cmpStr)
  if (names.length === 0) failures.push("no classes")
  const classes: Array<ClassDef> = []
  for (const cname of names) {
    const c = tableAt(classesTable, [cname]) ?? {}
    const recordField = strAt(c, "record_field")
    if (recordField === undefined || recordField.length === 0) {
      failures.push(`${cname}: record_field missing`)
    }
    const grain = strAt(c, "grain")
    if (grain !== "sentence" && grain !== "record") {
      failures.push(`${cname}: grain must be sentence or record`)
    }
    const instructions = strAt(c, "instructions")
    if (instructions === undefined || instructions.length === 0) {
      failures.push(`${cname}: instructions missing`)
    }
    const fieldsTable = tableAt(c, ["fields"]) ?? {}
    const fieldNames = Object.keys(fieldsTable).sort(cmpStr)
    if (fieldNames.length === 0) failures.push(`${cname}: no fields`)
    const fields: Array<FieldDef> = []
    for (const fname of fieldNames) {
      const f = tableAt(fieldsTable, [fname]) ?? {}
      const fieldType = strAt(f, "type") ?? "text"
      if (fieldType !== "text" && fieldType !== "list") {
        failures.push(`${cname}.${fname}: type ${JSON.stringify(fieldType)} refused`)
      }
      let items: string | undefined = undefined
      if (fieldType === "list") {
        items = strAt(f, "items")
        if (items !== "text") {
          failures.push(`${cname}.${fname}: a list may hold text only`)
        }
      }
      const finstructions = strAt(f, "instructions")
      if (finstructions === undefined || finstructions.length === 0) {
        failures.push(`${cname}.${fname}: instructions missing`)
      }
      let nullThreshold: number | undefined = undefined
      const rawThreshold = strAt(f, "null_threshold")
      if (rawThreshold !== undefined) {
        const n = Number(rawThreshold)
        if (!Number.isFinite(n) || n <= 0) {
          failures.push(`${cname}.${fname}: null_threshold must be a number above zero`)
        } else if (fieldType !== "text") {
          failures.push(`${cname}.${fname}: null_threshold takes no list`)
        } else {
          nullThreshold = n
        }
      }
      fields.push({
        name: fname,
        type: fieldType === "list" ? "list" : "text",
        items,
        instructions: finstructions ?? "",
        nullThreshold
      })
    }
    classes.push({
      name: cname,
      recordField: recordField ?? "",
      grain: grain === "record" ? "record" : "sentence",
      instructions: instructions ?? "",
      fields
    })
  }
  // the meta table, when the schema declares where its text lives
  let meta: SchemaMeta | undefined = undefined
  const metaTable = tableAt(raw, ["meta"])
  if (metaTable !== undefined) {
    const dataset = strAt(metaTable, "dataset") ?? ""
    const tableName = strAt(metaTable, "table") ?? ""
    const key = strAt(metaTable, "key") ?? ""
    const filter = strAt(metaTable, "filter") ?? ""
    if (dataset === "" || tableName === "" || key === "") {
      failures.push("meta: dataset, table and key are required when meta is declared")
    } else {
      meta = { dataset, table: tableName, key, filter }
    }
  }
  return { schema: { model: modelName, classes, meta }, failures }
}
