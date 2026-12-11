import type { NoteProps } from "../types"

/* A note says what the evidence does not establish, or what it means. A
   count in a note comes from the bake: the lint refuses a typed number of
   two digits or more in a note's own text. */

export function Note({ children }: NoteProps) {
  return <p className="note">{children}</p>
}
