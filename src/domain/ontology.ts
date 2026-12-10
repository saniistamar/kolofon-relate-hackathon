/**
 * The declared model: `ontology.yaml`, in the Ontology Graph Spec
 * 1.2.0 shape relate itself stores. One parse, one meaning, three
 * consumers: the build installs it (`db.ontology.set` + `apply`),
 * law 9 compares the store against it, and `kolofon model` writes
 * docs/model.md from it. Nothing declares the model twice.
 *
 * The parser reads both spellings of a stored document: the source
 * shape (`label`, `key`, `must_exist` flags) and the canonical form
 * the engine hands back from `db.ontology.get('json')` — there the
 * shorthand is `labels.identifier` and the flags are expanded into
 * named constraint entries. The meaning comparison looks at labels,
 * relationship types, endpoints, property keys and types — never at
 * bytes.
 */
import { parse as parseYaml } from "yaml"
import { cmpStr, type Json } from "./json.ts"

export type PropType = "STRING" | "INTEGER" | "FLOAT" | "ANY"

const PROP_TYPES: ReadonlySet<string> = new Set([
  "STRING",
  "INTEGER",
  "FLOAT",
  "ANY"
])

export interface PropDef {
  readonly type: PropType
  readonly key: boolean
  readonly mustExist: boolean
  readonly oneOf: ReadonlyArray<string> | undefined
}

export interface NodeDef {
  /** the document's key for the node type */
  readonly id: string
  readonly label: string
  readonly description: string
  readonly properties: Readonly<Record<string, PropDef>>
}

export interface RelDef {
  readonly id: string
  readonly type: string
  /** endpoint node ids; resolve to labels through the document */
  readonly from: string
  readonly to: string
  readonly description: string
  readonly properties: Readonly<Record<string, PropDef>>
}

export interface OntologyDoc {
  readonly id: string
  readonly name: string
  readonly nodes: Readonly<Record<string, NodeDef>>
  readonly relationships: Readonly<Record<string, RelDef>>
}

export const labelById = (doc: OntologyDoc): Readonly<Record<string, string>> => {
  const out: Record<string, string> = {}
  for (const id of Object.keys(doc.nodes)) out[id] = doc.nodes[id]!.label
  return out
}

// --- narrowing over Json ---------------------------------------------------

const isObj = (v: Json | undefined): v is { [k: string]: Json } =>
  typeof v === "object" && v !== null && !Array.isArray(v)

const objAt = (o: { [k: string]: Json }, k: string): { [k: string]: Json } | undefined => {
  const v = o[k]
  return isObj(v) ? v : undefined
}

const strAt = (o: { [k: string]: Json }, k: string): string | undefined => {
  const v = o[k]
  return typeof v === "string" ? v : undefined
}

const boolAt = (o: { [k: string]: Json }, k: string): boolean | undefined => {
  const v = o[k]
  return typeof v === "boolean" ? v : undefined
}

const strArrayAt = (
  o: { [k: string]: Json },
  k: string
): Array<string> | undefined => {
  const v = o[k]
  if (!Array.isArray(v)) return undefined
  const out: Array<string> = []
  for (const x of v) {
    if (typeof x !== "string") return undefined
    out.push(x)
  }
  return out
}

/** YAML gives unknown-shaped data; narrow it to Json or refuse. */
const asJson = (v: unknown): Json | undefined => {
  if (v === null) return null
  if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
    return v
  }
  if (Array.isArray(v)) {
    const out: Array<Json> = []
    for (const x of v) {
      const j = asJson(x)
      if (j === undefined) return undefined
      out.push(j)
    }
    return out
  }
  if (typeof v === "object") {
    const out: { [k: string]: Json } = {}
    for (const [k, x] of Object.entries(v as { [k: string]: unknown })) {
      const j = asJson(x)
      if (j === undefined) return undefined
      out[k] = j
    }
    return out
  }
  return undefined
}

// --- the parser --------------------------------------------------------------

interface ConstraintShape {
  readonly type: string
  readonly properties: ReadonlyArray<string>
}

interface OwnerRaw {
  readonly properties: { readonly [k: string]: Json }
  readonly constraints: ReadonlyArray<ConstraintShape>
}

const constraintShapes = (
  o: { [k: string]: Json },
  failures: Array<string>,
  owner: string
): ReadonlyArray<ConstraintShape> => {
  const out: Array<ConstraintShape> = []
  const table = objAt(o, "constraints")
  if (table === undefined) return out
  for (const id of Object.keys(table).sort(cmpStr)) {
    const c = table[id]
    if (!isObj(c)) {
      failures.push(`${owner}: constraint ${id} is not a map`)
      continue
    }
    const type = strAt(c, "type") ?? ""
    const props = strArrayAt(c, "properties") ?? []
    if (type === "" || props.length === 0) {
      failures.push(`${owner}: constraint ${id} lacks type or properties`)
      continue
    }
    out.push({ type, properties: props })
  }
  return out
}

const ownerRaw = (
  o: { [k: string]: Json },
  failures: Array<string>,
  owner: string
): OwnerRaw => {
  const props: { [k: string]: Json } = {}
  const propsTable = objAt(o, "properties") ?? {}
  for (const key of Object.keys(propsTable)) {
    const p = propsTable[key]
    if (isObj(p)) props[key] = p
    else failures.push(`${owner}: property ${key} is not a map`)
  }
  return { properties: props, constraints: constraintShapes(o, failures, owner) }
}

const propDef = (
  raw: Json,
  key: string,
  owner: string,
  constraints: ReadonlyArray<ConstraintShape>,
  failures: Array<string>
): PropDef => {
  const o = isObj(raw) ? raw : {}
  const type = strAt(o, "type") ?? "ANY"
  if (!PROP_TYPES.has(type)) {
    failures.push(`${owner}.${key}: unknown property type ${type}`)
  }
  const flagKey = boolAt(o, "key")
  const flagMust = boolAt(o, "must_exist")
  // the canonical form carries the flags as constraint entries
  let fromConstraintsKey = false
  let fromConstraintsMust = false
  for (const c of constraints) {
    if (!c.properties.includes(key)) continue
    if (c.type === "KEY") fromConstraintsKey = true
    if (c.type === "EXISTS") fromConstraintsMust = true
  }
  const oneOf = strArrayAt(o, "one_of")
  if (oneOf !== undefined && oneOf.length === 0) {
    failures.push(`${owner}.${key}: empty one_of`)
  }
  return {
    type: (PROP_TYPES.has(type) ? type : "ANY") as PropType,
    key: flagKey ?? fromConstraintsKey,
    mustExist: flagMust ?? fromConstraintsMust,
    oneOf
  }
}

const propsOf = (
  raw: OwnerRaw,
  owner: string,
  failures: Array<string>
): Record<string, PropDef> => {
  const out: Record<string, PropDef> = {}
  for (const key of Object.keys(raw.properties).sort(cmpStr)) {
    out[key] = propDef(
      raw.properties[key]!,
      key,
      owner,
      raw.constraints,
      failures
    )
  }
  return out
}

/** The OntologyDoc for a parsed document (source or canonical shape). */
export const ontologyFromJson = (
  raw: Json
): { doc: OntologyDoc | undefined; failures: Array<string> } => {
  const failures: Array<string> = []
  if (!isObj(raw)) {
    failures.push("the document is not a map")
    return { doc: undefined, failures }
  }
  const id = strAt(raw, "id")
  if (id === undefined) failures.push("the document has no id")
  const name = strAt(raw, "name") ?? id ?? ""
  const nodesTable = objAt(raw, "nodes")
  if (nodesTable === undefined) failures.push("the document has no nodes map")
  const relsTable = objAt(raw, "relationships")
  if (relsTable === undefined) {
    failures.push("the document has no relationships map")
  }
  const nodes: Record<string, NodeDef> = {}
  for (const nodeId of Object.keys(nodesTable ?? {}).sort(cmpStr)) {
    const entry = (nodesTable ?? {})[nodeId]
    if (!isObj(entry)) {
      failures.push(`node ${nodeId} is not a map`)
      continue
    }
    const owner = `node ${nodeId}`
    const rawOwner = ownerRaw(entry, failures, owner)
    const label =
      strAt(entry, "label") ??
      strAt(objAt(entry, "labels") ?? {}, "identifier") ??
      nodeId
    nodes[nodeId] = {
      id: nodeId,
      label,
      description: strAt(entry, "description") ?? "",
      properties: propsOf(rawOwner, owner, failures)
    }
  }
  const relationships: Record<string, RelDef> = {}
  for (const relId of Object.keys(relsTable ?? {}).sort(cmpStr)) {
    const entry = (relsTable ?? {})[relId]
    if (!isObj(entry)) {
      failures.push(`relationship ${relId} is not a map`)
      continue
    }
    const owner = `relationship ${relId}`
    const rawOwner = ownerRaw(entry, failures, owner)
    const type = strAt(entry, "type")
    if (type === undefined) failures.push(`${owner}: no type`)
    const from = strAt(objAt(entry, "from") ?? {}, "node")
    const to = strAt(objAt(entry, "to") ?? {}, "node")
    if (from === undefined) failures.push(`${owner}: from names no node`)
    if (to === undefined) failures.push(`${owner}: to names no node`)
    relationships[relId] = {
      id: relId,
      type: type ?? relId,
      from: from ?? "",
      to: to ?? "",
      description: strAt(entry, "description") ?? "",
      properties: propsOf(rawOwner, owner, failures)
    }
  }
  if (failures.length > 0) return { doc: undefined, failures }
  return {
    doc: {
      id: id ?? "",
      name,
      nodes,
      relationships
    },
    failures
  }
}

export interface ParsedOntology {
  /** the document as JSON — what `db.ontology.set` receives */
  readonly raw: Json
  readonly doc: OntologyDoc
}

/** Parse `ontology.yaml` (or the canonical JSON text): meaning out, refusals named. */
export const parseOntology = (
  text: string
): { parsed: ParsedOntology | undefined; failures: Array<string> } => {
  let raw: Json
  try {
    const value: unknown = parseYaml(text)
    const j = asJson(value)
    if (j === undefined) return { parsed: undefined, failures: ["the document is not JSON-shaped data"] }
    raw = j
  } catch (e) {
    return { parsed: undefined, failures: [`the document does not parse: ${e}`] }
  }
  const { doc, failures } = ontologyFromJson(raw)
  if (doc === undefined) return { parsed: undefined, failures }
  return { parsed: { raw, doc }, failures }
}

// --- the meaning comparison --------------------------------------------------

const setDiff = (
  declared: ReadonlyArray<string>,
  held: ReadonlyArray<string>,
  what: string
): Array<string> => {
  const a = new Set(declared)
  const b = new Set(held)
  const out: Array<string> = []
  for (const x of declared) {
    if (!b.has(x)) out.push(`${what} ${x} is declared but the store's ontology lacks it`)
  }
  for (const x of held) {
    if (!a.has(x)) out.push(`${what} ${x} is in the store's ontology but not declared`)
  }
  return out
}

const propDiffs = (
  declared: Readonly<Record<string, PropDef>>,
  held: Readonly<Record<string, PropDef>>,
  owner: string
): Array<string> => {
  const out: Array<string> = []
  for (const key of Object.keys(declared)) {
    const d = declared[key]!
    const h = held[key]
    if (h === undefined) {
      out.push(`${owner}.${key}: declared but the store's ontology lacks it`)
      continue
    }
    if (d.type !== h.type) {
      out.push(`${owner}.${key}: declared ${d.type}, the store's ontology holds ${h.type}`)
    }
    if (d.key !== h.key) {
      out.push(`${owner}.${key}: key ${d.key} in the declaration, ${h.key} in the store`)
    }
    if (d.mustExist !== h.mustExist) {
      out.push(
        `${owner}.${key}: must_exist ${d.mustExist} in the declaration, ${h.mustExist} in the store`
      )
    }
    const dSet = new Set(d.oneOf ?? [])
    const hSet = new Set(h.oneOf ?? [])
    for (const v of d.oneOf ?? []) {
      if (!hSet.has(v)) out.push(`${owner}.${key}: one_of value ${v} missing in the store`)
    }
    for (const v of h.oneOf ?? []) {
      if (!dSet.has(v)) out.push(`${owner}.${key}: one_of value ${v} not declared`)
    }
  }
  for (const key of Object.keys(held)) {
    if (declared[key] === undefined) {
      out.push(`${owner}.${key}: in the store's ontology but not declared`)
    }
  }
  return out
}

/**
 * The meaning of two documents: labels, relationship types, endpoints,
 * property keys and types. Descriptions and bytes never matter.
 */
export const ontologyDiffs = (
  declared: OntologyDoc,
  held: OntologyDoc
): Array<string> => {
  const out: Array<string> = []
  const declaredLabels = Object.keys(declared.nodes).map((id) => declared.nodes[id]!.label)
  const heldLabels = Object.keys(held.nodes).map((id) => held.nodes[id]!.label)
  out.push(...setDiff(declaredLabels.sort(cmpStr), heldLabels.sort(cmpStr), "label"))
  out.push(
    ...setDiff(
      Object.keys(declared.relationships).map((id) => declared.relationships[id]!.type),
      Object.keys(held.relationships).map((id) => held.relationships[id]!.type),
      "relationship type"
    )
  )
  // endpoints: the declared endpoint labels against the held ones
  const heldLabelsById: Record<string, string> = {}
  for (const id of Object.keys(held.nodes)) heldLabelsById[id] = held.nodes[id]!.label
  for (const id of Object.keys(declared.relationships)) {
    const d = declared.relationships[id]!
    const h = held.relationships[id]
    if (h === undefined) continue
    const dFrom = declared.nodes[d.from]?.label ?? d.from
    const dTo = declared.nodes[d.to]?.label ?? d.to
    const hFrom = heldLabelsById[h.from] ?? h.from
    const hTo = heldLabelsById[h.to] ?? h.to
    if (dFrom !== hFrom || dTo !== hTo) {
      out.push(`${d.type}: endpoints ${dFrom}->${dTo} declared, ${hFrom}->${hTo} in the store`)
    }
    out.push(...propDiffs(d.properties, h.properties, d.type))
  }
  for (const id of Object.keys(declared.nodes)) {
    const d = declared.nodes[id]!
    const h = Object.values(held.nodes).find((n) => n.label === d.label)
    if (h === undefined) continue
    out.push(...propDiffs(d.properties, h.properties, d.label))
  }
  return out
}

// --- row checks (law 9, second half) ------------------------------------------

const valueProblems = (
  owner: string,
  key: string,
  def: PropDef,
  v: Json
): Array<string> => {
  const out: Array<string> = []
  if (def.type === "STRING" && typeof v !== "string") {
    out.push(`${owner}.${key}: STRING holds ${typeof v}`)
  }
  if (def.type === "INTEGER" && !(typeof v === "number" && Number.isInteger(v))) {
    out.push(`${owner}.${key}: INTEGER holds ${JSON.stringify(v)}`)
  }
  if (def.type === "FLOAT" && typeof v !== "number") {
    out.push(`${owner}.${key}: FLOAT holds ${typeof v}`)
  }
  if (def.oneOf !== undefined && typeof v === "string" && !def.oneOf.includes(v)) {
    out.push(`${owner}.${key}: ${JSON.stringify(v)} is not one of ${def.oneOf.join(", ")}`)
  }
  return out
}

/** One node row against the declared model. */
export const nodeRowProblems = (
  doc: OntologyDoc,
  label: string,
  props: { readonly [k: string]: Json }
): Array<string> => {
  const node = Object.values(doc.nodes).find((n) => n.label === label)
  if (node === undefined) return [`label ${label} is not declared`]
  const out: Array<string> = []
  for (const key of Object.keys(props)) {
    const def = node.properties[key]
    if (def === undefined) {
      out.push(`${label}.${key}: property not declared`)
      continue
    }
    out.push(...valueProblems(label, key, def, props[key]!))
  }
  return out
}

/** One relationship row against the declared model. A type may carry
 *  two endpoint shapes — READ_FROM runs Record to Table and Page to
 *  Table — so the row matches the declared shape whose endpoints are
 *  its own. */
export const relRowProblems = (
  doc: OntologyDoc,
  type: string,
  fromLabel: string,
  toLabel: string,
  props: { readonly [k: string]: Json }
): Array<string> => {
  const labels = labelById(doc)
  const candidates = Object.values(doc.relationships).filter((r) => r.type === type)
  if (candidates.length === 0) return [`relationship type ${type} is not declared`]
  const rel = candidates.find((r) =>
    (labels[r.from] ?? r.from) === fromLabel &&
    (labels[r.to] ?? r.to) === toLabel
  )
  if (rel === undefined) {
    const shapes = candidates
      .map((r) => `${labels[r.from] ?? r.from}->${labels[r.to] ?? r.to}`)
      .join(", ")
    return [`${type}: ${fromLabel}->${toLabel} against the declared ${shapes}`]
  }
  const out: Array<string> = []
  for (const key of Object.keys(props)) {
    const def = rel.properties[key]
    if (def === undefined) {
      out.push(`${type}.${key}: property not declared`)
      continue
    }
    out.push(...valueProblems(type, key, def, props[key]!))
  }
  return out
}

// --- the statement text ---------------------------------------------------------

/** A text as one Cypher single-quoted literal. */
export const cypherStringLiteral = (text: string): string =>
  text
    .replaceAll("\\", "\\\\")
    .replaceAll("'", "\\'")
    .replaceAll("\n", "\\n")
    .replaceAll("\r", "\\r")
    .replaceAll("\t", "\\t")
