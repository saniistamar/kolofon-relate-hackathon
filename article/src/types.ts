/* The contract of the baked data, kolofon/004 D6.
   The bake (kolofon article build) writes article/data/acts.json in this
   shape; the page reads every number, row and quotation from it. */

export interface Attribution {
  dataset: string
  licence: string
}

export interface Quote {
  text: string
  record: string
  field: string
  place: string
}

export interface QueryNumber {
  value: number
  rule: string
}

export type Shape =
  | "bars"
  | "dots"
  | "pair"
  | "tree"
  | "chain"
  | "rows"
  | "quote"
  | "metric"

export interface Query {
  id: string
  /** The short label a panel's tab carries. */
  label?: string
  question: string
  statement: string
  /** The query's own params, shown beside the statement. */
  params?: Record<string, string>
  rows: number
  shape: Shape
  result: Result
  numbers?: QueryNumber[]
  quote?: Quote
  note?: string
  source?: string
  empty?: string
  /** The confidence of a resolution lead, when the query reads one.
      A reading under 0.50 is named weak in the panel's note (K06). */
  confidence?: number
  /** Marks a statement as a placeholder until the bake copies the
      query file's statement in (F1a). */
  provisional?: true
}

export interface Result {
  /* rows */
  head?: string[]
  rows?: string[][]
  /* bars */
  bars?: { label: string; value: number }[]
  /* dots: k of n */
  hit?: number
  of?: number
  label?: string
  /* pair: two things and what joins them, drawn once or twice */
  pairs?: {
    left: string
    leftSmall?: string
    join: string
    right: string
    rightSmall?: string
    dashed?: boolean
  }[]
  /* tree: one thing and what hangs from it */
  root?: string
  rootSmall?: string
  caption?: string
  children?: { name: string; small?: string }[]
  /* chain: a line of resolutions */
  steps?: { name: string; small?: string; kind?: string }[]
  /* quote */
  records?: number
}

export interface Act {
  id: string
  movement: string
  title: string
  /* The prose lives once, in article/content/prose/act-*.md (F2).
      The page reads the files at build time. A bake may still carry
      prose for an act, but it must equal the file's text, and the
      article's lint says so. */
  prose?: string[]
  queries: Query[]
  thread: { pin: string; target: string }
}

export interface RevealQuestion {
  act?: string
  id?: string
  question: string
  answer?: string
}

export interface RevealPath {
  id?: string
  note?: string
  path: string[]
}

/* The plate's dimensions, read from the catalogue row (F4). The
   designer's constants are the fallback for a bake that does not
   carry them, and the page says which it used. */
export interface PlateSpec {
  record: string
  source: string
  leaves: number
  leafMm: [number, number]
  linesPerLeaf: number
  holes: number
}

export interface ActsData {
  digest: string
  attribution: Attribution[]
  acts: Act[]
  reveal: { questions: RevealQuestion[]; paths: RevealPath[] }
  fixture?: boolean
  plate?: PlateSpec | null
  /** The cover, about, object, footer and afterword prose, baked from
      article/content/prose/. */
  prose?: {
    cover: { title: string; deck: string }
    about: string[]
    object: string[]
    footer: { data: string; scholarship: string; draft: string }
    afterword: { movement: string; title: string; paragraphs: string[] }
  }
}

export interface Doc {
  fields: Map<string, string>
  paragraphs: string[]
}
