import { useReader } from "../numbers"
import type { RefProps } from "../types"

/* Words that point to one evidence. The mark after them prints the
   evidence's number in brackets, and clicking the words opens its tab. The
   number is read from the store, never typed. The underline is not a
   decoration: it marks the citation whose evidence is open now.

   An anchor, not a button: a button is an atomic inline, and a browser may
   end a line after it, throwing a following full stop onto a line of its
   own. The address is the evidence's, so the link is true even if the
   click is refused. */
export function Ref({ to, children }: RefProps) {
  const reader = useReader()
  const entry = reader.numbers.get(to)
  /* The lint refuses a reference to an id that is not there, so this page
     is never built with one; the words stand alone if it is. */
  if (entry === undefined) return <>{children}</>
  const selected = reader.openedIn(entry.chapter) === entry.number
  return (
    <a
      className={selected ? "ref on" : "ref"}
      href={`#e=${encodeURIComponent(entry.id ?? String(entry.number))}`}
      data-ref={entry.number}
      onClick={(event) => {
        event.preventDefault()
        reader.open(entry)
      }}
      aria-label={`Evidence ${entry.number}`}
    >
      {children}
      <sup>[{entry.number}]</sup>
    </a>
  )
}
