import type { EvidenceProps } from "./types"

/* A tab, and nothing more. Its two fields are the id a <Ref> names and the
   caption the tab strip prints. The body is whatever follows. The store
   reads this component to number the tabs; the widget reads it to build
   the strip; nothing else knows it exists. */

export function Evidence({ children }: EvidenceProps) {
  return <div className="evidence">{children}</div>
}
