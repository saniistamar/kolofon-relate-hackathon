/**
 * The relation row both emitters share (readings.py, native.py):
 *
 *   {origin, dataset, src_label, src_name, relation, tgt_label,
 *    tgt_name, props}
 *
 * The keys are the Python dict's keys: the canonical JSON the parity
 * oracle compares is keyed exactly so. A row with a null relation is
 * a node note, not an edge.
 */
import type { Json } from "./json.ts"

export type PropValue = string | number | null

/** A JSON value as a row prop: primitives pass, the rest is null. */
export const asProp = (v: Json | undefined): PropValue => {
  if (v === undefined || v === null) return null
  if (typeof v === "string") return v
  if (typeof v === "number") return v
  if (typeof v === "boolean") return v ? "true" : "false"
  return null
}

export interface Row {
  readonly origin: string
  readonly dataset: string
  readonly src_label: string
  readonly src_name: string
  readonly relation: string | null
  readonly tgt_label: string | null
  readonly tgt_name: string | null
  readonly props: { readonly [key: string]: PropValue }
}

export interface Failure {
  readonly dataset: string
  readonly class: string
  readonly record: string
  readonly index: number
  readonly kind: string
  readonly detail: string
}

export const failure = (
  base: { dataset: string; class: string; record: string; index: number },
  kind: string,
  detail: string
): Failure => ({ ...base, kind, detail })

/** readings.GATING: the failure kinds that fail the run. */
export const GATING: ReadonlySet<string> = new Set([
  "value_not_in_text",
  "truncated",
  "bad_type",
  "missing_answer",
  "http_error"
])
