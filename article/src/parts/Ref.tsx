import { useReader } from "../numbers"
import type { RefProps } from "../types"

/* Words that point to one evidence. The mark after them prints the
   evidence's number, and clicking the words opens its tab. The number is
   read from the store, never typed. */

export function Ref({ to, children }: RefProps) {
  const reader = useReader()
  const entry = reader.numbers.get(to)
  /* The lint refuses a reference to an id that is not there, so this page
     is never built with one; the words stand alone if it is. */
  if (entry === undefined) return <>{children}</>
  return (
    <button
      type="button"
      className="ref"
      data-ref={entry.number}
      onClick={() => reader.open(entry)}
      aria-label={`Evidence ${entry.number}`}
    >
      {children}
      <sup>E{entry.number}</sup>
    </button>
  )
}
