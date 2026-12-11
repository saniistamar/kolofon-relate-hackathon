/**
 * The resolution layer as one run (checkpoint 04, section 4): the
 * register is the six heuristics, one file each, and the eight
 * structural properties they read. A run builds the graph the layers
 * wrote, walks the heuristics, and returns the lead rows and the
 * report.
 *
 * The rules that bind every heuristic (kolofon/004 D2):
 *  - a heuristic reads structural properties of the graph, never the
 *    letters of a string; a heuristic names no value of the store; it
 *    may declare the notation a dataset declares and set a number;
 *  - a heuristic merges nothing; it writes only FOLDS_TO, FORMS_TO,
 *    VARIANT_OF, GLOSS_OF and USED_AS, and every lead carries its
 *    `heuristic` and its `basis`; the count of every label is the
 *    same before and after it runs;
 *  - the layer is a cache: a run builds it, and a later run builds it
 *    again.
 */
import type { Json } from "../json.ts"
import { cmpStr } from "../json.ts"
import type { Row } from "../rows.ts"
import type { Vault } from "../vault.ts"
import { buildGraph, type GraphView } from "./graph.ts"
import { foldLeads, type FoldResult } from "./fold.ts"
import { HEURISTIC as FOLD_HEURISTIC } from "./fold.ts"
import { identifierForm, type FormResult } from "./identifier-form.ts"
import { HEURISTIC as FORM_HEURISTIC } from "./identifier-form.ts"
import { glossLeads, type GlossResult } from "./gloss.ts"
import { HEURISTIC as GLOSS_HEURISTIC } from "./gloss.ts"
import { kbLabel, type KbLabelResult } from "./kb-label.ts"
import { HEURISTIC as KB_HEURISTIC } from "./kb-label.ts"
import { kindByStructure, type KindResult } from "./kind-by-structure.ts"
import { HEURISTIC as KIND_HEURISTIC } from "./kind-by-structure.ts"
import { nearName, type NearNameResult } from "./near-name.ts"
import { HEURISTIC as NEAR_HEURISTIC } from "./near-name.ts"
import type { InterpretationStats } from "../interpretation.ts"

export interface ResolutionReport {
  /** the leads per heuristic, as the store's manifest counts them */
  readonly heuristics: Record<string, number>
  readonly json: Json
}

export interface ResolutionRun {
  readonly rows: Array<Row>
  readonly graph: GraphView
  readonly report: ResolutionReport
}

/** The register of the heuristics: the declared names a lead's
 *  `heuristic` may carry (law 6). */
export const DECLARED_HEURISTICS: ReadonlyArray<string> = [
  FOLD_HEURISTIC,
  FORM_HEURISTIC,
  NEAR_HEURISTIC,
  GLOSS_HEURISTIC,
  KIND_HEURISTIC,
  KB_HEURISTIC
].sort(cmpStr)

export const LIBRARY = "british-library"

/** The field text behind a Record: the gloss pairs read the gap
 *  between a word and its bracket in the value itself. */
export type FieldText = (record: string, field: string) => string | undefined

export const runResolution = (
  vault: Vault,
  stats: InterpretationStats,
  textOf: FieldText
): ResolutionRun => {
  const graph = buildGraph(vault, new Set(stats.readValues))

  const fold: FoldResult = foldLeads(graph)
  const form: FormResult = identifierForm(graph, LIBRARY)
  const near: NearNameResult = nearName(graph)
  const gloss: GlossResult = glossLeads(graph, textOf)
  const kind: KindResult = kindByStructure(graph)
  const kb: KbLabelResult = kbLabel(graph)

  const rows: Array<Row> = []
  const counts: Record<string, number> = {}
  const take = (heuristic: string, rs: Array<Row>): void => {
    counts[heuristic] = (counts[heuristic] ?? 0) + rs.length
    rows.push(...rs)
  }
  take(fold.heuristic, fold.rows)
  take(form.heuristic, form.rows)
  take(near.heuristic, near.rows)
  take(gloss.heuristic, gloss.rows)
  take(kind.heuristic, kind.rows)
  take(kb.heuristic, kb.rows)

  // the pairs a person may want to rule on, for the ledger of
  // verdicts in step 1.9 (kolofon/004, phase 1)
  const ledger: Array<Json> = []
  for (const r of near.resolved.sort((a, b) => cmpStr(`${a.from}->${a.to}`, `${b.from}->${b.to}`))) {
    ledger.push({
      pair: `${r.from} -> ${r.to}`,
      heuristic: near.heuristic,
      lead: "VARIANT_OF",
      basis: `${r.leg}: ${r.basis}`
    })
  }
  for (const r of gloss.resolved.sort((a, b) => cmpStr(`${a.gloss}->${a.glossed}`, `${b.gloss}->${b.glossed}`))) {
    ledger.push({
      pair: `${r.gloss} -> ${r.glossed}`,
      heuristic: gloss.heuristic,
      lead: "GLOSS_OF",
      basis: r.basis
    })
  }
  for (const v of gloss.variants) {
    ledger.push({
      pair: `${v.from} -> ${v.to}`,
      heuristic: gloss.heuristic,
      lead: "VARIANT_OF",
      basis: v.basis
    })
  }
  for (const r of form.resolved) {
    ledger.push({
      pair: `${r.from} -> ${r.to}`,
      heuristic: form.heuristic,
      lead: "FORMS_TO",
      basis: r.basis
    })
  }

  const json = {
    interpretation: {
      mentions: stats.mentions,
      interpretations: stats.interpretations,
      bySource: stats.bySource,
      failuresByKind: stats.failuresByKind
    },
    heuristics: {
      fold: {
        reads: ["the strings of the store (5.3 ranks them)"],
        writes: ["FOLDS_TO"],
        parameters: fold.parameters,
        leads: fold.resolved.length,
        resolved: fold.resolved.map((r) => ({ from: r.from, to: r.to, basis: r.basis })),
        refused: []
      },
      identifier_form: {
        reads: ["the identifier of a record (5.6), with the notation of its dataset"],
        writes: ["FORMS_TO"],
        parameters: form.parameters,
        notation_check: form.check.failures,
        leads: form.resolved.length,
        resolved: form.resolved.map((r) => ({ from: r.from, to: r.to, basis: r.basis })),
        refused: form.refused
      },
      near_name: {
        reads: ["the reach (5.3)", "one record names both (5.4)", "the frame (5.5)", "how a reading takes it (5.2)"],
        writes: ["VARIANT_OF"],
        parameters: near.parameters,
        leads: near.resolved.length,
        resolved: near.resolved.map((r) => ({ from: r.from, to: r.to, leg: r.leg, basis: r.basis })),
        refused: near.refused
      },
      gloss: {
        reads: ["one value pairs two strings (5.8)", "what reaches a string (5.1), as the anchor"],
        writes: ["GLOSS_OF", "VARIANT_OF"],
        parameters: gloss.parameters,
        leads: gloss.resolved.length + gloss.variants.length,
        resolved: gloss.resolved.map((r) => ({ gloss: r.gloss, glossed: r.glossed, basis: r.basis, records: r.records })),
        variants: gloss.variants,
        refused: gloss.refused
      },
      kind_by_structure: {
        reads: ["what reaches a string (5.1)", "how a reading takes it (5.2)"],
        writes: ["USED_AS"],
        parameters: kind.parameters,
        leads: kind.resolved.length,
        register: kind.register,
        resolved_count: kind.resolved.length,
        refused: kind.refused
      },
      kb_label: {
        reads: ["a row of the KB (5.7)", "the strings a reading took as places (5.2)"],
        writes: [],
        parameters: kb.parameters,
        leads: 0,
        resolved: kb.resolved,
        stopped_at_label: kb.stopped,
        refused: kb.refused
      }
    },
    ledger
  }

  // the report is data: deterministic, and the store's counts per
  // heuristic equal it (law 8 of the twelve)
  return { rows, graph, report: { heuristics: counts, json: json as unknown as Json } }
}
