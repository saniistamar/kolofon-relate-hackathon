import type { SourceProps } from "../types"

/* Where the evidence comes from, in one line: the archive, the field,
   the question. */
export function Source({ children }: SourceProps) {
  return <div className="source">{children}</div>
}
