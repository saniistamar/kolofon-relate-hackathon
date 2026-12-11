/* The contract of a chapter file.

   A chapter is one stage: its words on the left, its evidence on the
   right, and a step for every evidence as the reader scrolls. The words
   and the bodies of the evidence are free JSX; the fields here are data.
   Numbers are never data: a chapter is numbered by its place in the list,
   an evidence by its place after the evidence before it, in document
   order. */

import type { ReactNode } from "react"

export interface Chapter {
  /** The chapter's name, as the index and the masthead print it. */
  readonly title: string
  /** Where and when, printed under the number: "Buleleng · 1814". */
  readonly kicker: string
  /** A few short paragraphs. They prime the reader for the widget and no
   * more; a <Ref to="…"> inside them opens that evidence. */
  readonly prose: ReactNode
  /** <Evidence> elements, in tab order. The first one is open. A chapter
   * carries five at most. */
  readonly evidence: ReactNode
}

export interface EvidenceProps {
  /** What a <Ref> names, and what the address carries. Optional: a tab
      nobody refers to is still reached by its tab and its number. */
  readonly id?: string
  /** The tab's caption, printed after its number. */
  readonly label: string
  /** The questions this evidence's graph view shows, in order. Omitted: the
      evidence has no graph view. Each id must be a question the bake ran. */
  readonly graph?: string | readonly string[]
  readonly children?: ReactNode
}

export interface RefProps {
  /** The id of an <Evidence> in this chapter, or in another one. */
  readonly to: string
  readonly children?: ReactNode
}

/* The parts of an evidence body. Each is a component, not a slot: a body
   is whatever components a chapter's author puts in it, in any order. */

export interface NoteProps {
  readonly children?: ReactNode
}

export interface QuoteProps {
  /** The record whose field the quotation must appear in, byte for byte.
      The lint refuses a quotation the record does not hold. */
  readonly record: string
  readonly children?: ReactNode
}

export interface SourceProps {
  readonly children?: ReactNode
}

export interface LinksProps {
  readonly children?: ReactNode
}

/* The baked data, written by `kolofon article build` into
   article/data/article.json. See docs/article.md. */

export interface Row {
  readonly [column: string]: string | number | null | readonly (string | number | null)[]
}

export interface Question {
  /** The question in plain words, as the panel's head prints it. */
  readonly question: string
  /** The statement exactly as the store ran it. */
  readonly statement: string
  readonly columns: readonly string[]
  readonly rows: readonly Row[]
  /** Why the answer is empty. Required when the answer is empty. */
  readonly empty?: string
}

export interface PlateRow {
  readonly record: string
  readonly source: string
  readonly leaves: number
  readonly leafMm: readonly [number, number]
  readonly linesPerLeaf: number
  readonly holes: number
}

export interface Attribution {
  readonly dataset: string
  readonly licence: string
}

export interface ShelfSquare {
  /** The shelfmark, short: "Add MS 12277". */
  readonly r: string
  /** 0 none of the collectors, 1 Crawfurd, 2 Mackenzie, 3 Raffles, 4 two. */
  readonly c: number
  /** "g" a gift record, "p" a paper descendant, "" neither. */
  readonly m: string
}

export interface LeftOut {
  /** The table the column sits in. */
  readonly table: string
  /** The column the hand-off emptied. */
  readonly column: string
  /** How many rows carried a value before it was emptied. */
  readonly rows: number
}

export interface ArticleData {
  /** The store's digest: the page prints it, and the bake refuses a mismatch. */
  readonly digest: string
  readonly attribution: readonly Attribution[]
  readonly plate: PlateRow | null
  readonly queries: Readonly<Record<string, Question>>
  /** The archive's own words, by shelfmark, field for field. */
  readonly records: Readonly<Record<string, Readonly<Record<string, string>>>>
  readonly shelf: readonly ShelfSquare[]
  readonly silent: { readonly total: number; readonly withHistory: number }
  readonly counts: { readonly records: number }
  /** Wikidata's labels, by qid, as the fetched table prints them. */
  readonly labels: Readonly<Record<string, string>>
  /** What the hand-off left out of the public tables. */
  readonly leftout: readonly LeftOut[]
}
