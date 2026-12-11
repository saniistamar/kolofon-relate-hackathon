import type { QuoteProps } from "../types"

/* The catalogue's words, inside a sentence. The record is named, so the
   lint holds the quotation to that record's fields, code point for code
   point. A quotation from outside the records is prose, not this part. */

export function Quoted({ children }: QuoteProps) {
  return <q>{children}</q>
}
