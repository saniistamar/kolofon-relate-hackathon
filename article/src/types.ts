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
  question: string
  statement: string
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
  [key: string]: unknown
}

export interface Act {
  id: string
  movement: string
  title: string
  prose: string[]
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

export interface ActsData {
  digest: string
  attribution: Attribution[]
  acts: Act[]
  reveal: { questions: RevealQuestion[]; paths: RevealPath[] }
  fixture?: boolean
}

export interface Doc {
  fields: Map<string, string>
  paragraphs: string[]
}
