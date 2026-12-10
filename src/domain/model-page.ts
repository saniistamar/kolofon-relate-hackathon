/**
 * The generated model page: `kolofon model` writes docs/model.md from
 * `ontology.yaml` and the store's own counts. Deterministic — two
 * runs, same bytes — so the check can compare the file with the model.
 */
import { cmpStr } from "./json.ts"
import type { OntologyDoc, PropDef } from "./ontology.ts"

const comma = (n: number): string => n.toLocaleString("en-US")

const oneOfNote = (def: PropDef): string =>
  def.oneOf !== undefined ? `, one of ${def.oneOf.join(", ")}` : ""

const flagNote = (def: PropDef): string => {
  const notes: Array<string> = []
  if (def.key) notes.push("key")
  if (def.mustExist) notes.push("must exist")
  return notes.join(", ")
}

const propKeys = (
  props: Readonly<Record<string, PropDef>>
): Array<string> => Object.keys(props).sort(cmpStr)

export const modelPage = (
  doc: OntologyDoc,
  nodeCounts: Readonly<Record<string, number>>
): string => {
  const lines: Array<string> = []
  lines.push("# The model")
  lines.push("")
  lines.push("Generated from `ontology.yaml` by `kolofon model`; `mise run build`")
  lines.push("rewrites it. Do not edit by hand.")
  lines.push("")
  lines.push("The graph is `kolofon.rl`, a Relate store. The build installs this")
  lines.push("document as the store's graph type: it opens the store once for")
  lines.push("writing, runs `db.ontology.set`, applies it with `db.ontology.apply()`,")
  lines.push("and the checkpoint carries both. What a node or a relation may say is")
  lines.push("declared there, and earned note by note in `docs/fields.md`.")
  lines.push("")
  lines.push("## Nodes")
  lines.push("")
  lines.push("| Label | Count of a kind | Properties |")
  lines.push("| --- | --- | --- |")
  for (const id of Object.keys(doc.nodes).sort(cmpStr)) {
    const n = doc.nodes[id]!
    const count = nodeCounts[n.label] ?? 0
    const keys = propKeys(n.properties)
      .map((k) => `\`${k}\``)
      .join(", ")
    lines.push(`| ${n.label} | ${comma(count)} | ${keys} |`)
  }
  lines.push("")
  lines.push("Counts are of the current store; `mise run build` refreshes them.")
  lines.push("")
  lines.push("## Relations")
  lines.push("")
  lines.push("| Relation | Says | Properties |")
  lines.push("| --- | --- | --- |")
  for (const id of Object.keys(doc.relationships).sort(cmpStr)) {
    const r = doc.relationships[id]!
    const keys = propKeys(r.properties)
      .map((k) => `\`${k}\``)
      .join(", ")
    const says = r.description.replaceAll("\n", " ").trim()
    lines.push(`| \`${r.type}\` | ${says} | ${keys} |`)
  }
  lines.push("")
  lines.push("## Properties")
  lines.push("")
  lines.push("Every property, its type, and what the declaration asserts of it.")
  lines.push("")
  for (const id of Object.keys(doc.nodes).sort(cmpStr)) {
    const n = doc.nodes[id]!
    lines.push(`### ${n.label}`)
    lines.push("")
    lines.push("| Property | Type | Asserted |")
    lines.push("| --- | --- | --- |")
    for (const key of propKeys(n.properties)) {
      const def = n.properties[key]!
      lines.push(
        `| \`${key}\` | ${def.type}${oneOfNote(def)} | ${flagNote(def)} |`
      )
    }
    lines.push("")
  }
  for (const id of Object.keys(doc.relationships).sort(cmpStr)) {
    const r = doc.relationships[id]!
    lines.push(`### ${r.type}`)
    lines.push("")
    lines.push("| Property | Type | Asserted |")
    lines.push("| --- | --- | --- |")
    for (const key of propKeys(r.properties)) {
      const def = r.properties[key]!
      lines.push(
        `| \`${key}\` | ${def.type}${oneOfNote(def)} | ${flagNote(def)} |`
      )
    }
    lines.push("")
  }
  lines.push("The origins are `native`, `inferred` and `decided` (docs/laws.md).")
  lines.push("")
  return lines.join("\n")
}
