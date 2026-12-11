import { createContext, useContext } from "react"
import type { EvidenceEntry } from "./store"

/* What a <Ref> needs from the page: the number of the evidence it names,
   and the way to open it. The article provides one reader; a piece used
   outside it is a mistake, not a silent no-op. */

export interface Reader {
  /** Every id the article gives, with the entry it names. */
  readonly numbers: ReadonlyMap<string, EvidenceEntry>
  /** Open an evidence: scroll to its chapter and make its tab active. */
  readonly open: (entry: EvidenceEntry) => void
  /** The number of the evidence open in a chapter, or its first tab. */
  readonly openedIn: (chapter: number) => number | null
}

export const ReaderContext = createContext<Reader | null>(null)

export function useReader(): Reader {
  const reader = useContext(ReaderContext)
  if (reader === null) throw new Error("a Ref or a Widget sits outside the article")
  return reader
}
