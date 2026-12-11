import type { QuoteProps } from "../types"

/* The catalogue's own words. The record is named, so the lint can hold
   the quotation to that record's fields, by code points. A quotation from
   outside the records is prose, not this part. */

export function Quote({ children }: QuoteProps) {
  return <blockquote>“{children}”</blockquote>
}
