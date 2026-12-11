/**
 * The form of an identifier (checkpoint 04, 6.2).
 *
 * Reads. The identifier of a record (5.6), with the notation of its
 * dataset; the names that a mention carries, which are not
 * identifiers.
 *
 * Rule. For a dataset, a Name that is not an identifier takes
 * FORMS_TO an identifier of a Record of that dataset when three
 * things hold: the first word of the Name is a collection word of the
 * dataset; the Name and the identifier are equal under the notation
 * of the dataset — the key of the fold with the abbreviations of the
 * notation removed where they are not the first word; and that
 * identifier is the only one equal to the Name.
 *
 * Writes. FORMS_TO, Name to Name. IDENTIFIED_BY, which is layer 1,
 * then gives the Record.
 *
 * The notation is not a value the heuristic happens to know: it is
 * declared in `notation.ts` and the build checks the declaration
 * against the identifiers themselves (item 48). The repair of the
 * overfitting test (checkpoint 04, 7.1): the heuristic reads the
 * declared notation instead of naming a token of the store.
 *
 * Refusals (checkpoint 04, section 8): no word is added, no range, no
 * bracketed suffix, no shelf of another library — the Name and the
 * identifier must be equal under the notation, and nothing else.
 */
import type { Row } from "../rows.ts"
import { foldKey } from "./graph.ts"
import type { GraphView } from "./graph.ts"
import { declareNotation, notationKey, type NotationCheck } from "./notation.ts"

export interface Refusal {
  readonly value: string
  readonly reason: string
}

export interface FormResult {
  readonly heuristic: string
  readonly rows: Array<Row>
  readonly check: NotationCheck
  readonly resolved: Array<{ readonly from: string; readonly to: string; readonly basis: string }>
  readonly refused: Array<Refusal>
  readonly parameters: { readonly [k: string]: string | number | ReadonlyArray<string> }
}

export const HEURISTIC = "identifier_form"

export const identifierForm = (graph: GraphView, dataset: string): FormResult => {
  const rows: Array<Row> = []
  const resolved: Array<{ from: string; to: string; basis: string }> = []
  const refused: Array<Refusal> = []

  const ids = graph.identifiers.get(dataset)
  const idList = ids !== undefined ? Array.from(ids).sort() : []
  const check = declareNotation(dataset, idList)
  const idSet = new Set(idList)

  const parameters: { [k: string]: string | number | ReadonlyArray<string> } = {
    dataset,
    identifiers: idList.length,
    collection_words: check.notation.collectionWords,
    abbreviations: check.notation.abbreviations
  }

  if (check.failures.length > 0 || idList.length === 0) {
    return {
      heuristic: HEURISTIC,
      rows,
      check,
      resolved,
      refused: [{ value: "*", reason: check.failures.join("; ") || "no identifiers" }],
      parameters
    }
  }

  const abbreviations = new Set(check.notation.abbreviations)
  const collectionGate = new RegExp(
    `^\\s*(${check.notation.collectionWords.join("|")})\\b`,
    "i"
  )
  const canonById = new Map<string, Array<string>>()
  for (const id of idList) {
    const key = notationKey(foldKey(id), abbreviations)
    const held = canonById.get(key)
    if (held === undefined) canonById.set(key, [id])
    else held.push(id)
  }

  // the names the prose carries, which are not identifiers
  const proseNames = Array.from(graph.names.keys())
    .filter((n) => graph.names.get(n)!.mentions.length > 0)
    .sort()

  for (const name of proseNames) {
    if (idSet.has(name)) continue
    if (!collectionGate.test(name)) continue
    const key = notationKey(foldKey(name), abbreviations)
    const candidates = canonById.get(key)
    if (candidates === undefined) {
      refused.push({ value: name, reason: "no identifier matches under the notation" })
      continue
    }
    if (candidates.length > 1) {
      refused.push({
        value: name,
        reason: `the notation matches ${candidates.length} identifiers`
      })
      continue
    }
    const target = candidates[0]!
    // the abbreviations the notation dropped, if it dropped any
    const plain = foldKey(name).split(/\s+/)
    const targetPlain = foldKey(target).split(/\s+/)
    const dropped = targetPlain.filter(
      (t, i) => i > 0 && abbreviations.has(t) && !plain.includes(t)
    )
    const basis = dropped.length > 0
      ? `notation of ${dataset}: ${dropped.join(", ")} dropped`
      : `notation of ${dataset}: dots and whitespace`
    resolved.push({ from: name, to: target, basis })
    rows.push({
      origin: "resolved",
      dataset,
      src_label: "Name",
      src_name: name,
      relation: "FORMS_TO",
      tgt_label: "Name",
      tgt_name: target,
      props: { heuristic: HEURISTIC, basis }
    })
  }

  return { heuristic: HEURISTIC, rows, check, resolved, refused, parameters }
}
