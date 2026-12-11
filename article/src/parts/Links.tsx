import type { LinksProps } from "../types"

/* The ways out of a tab: the explorer, the Library's own record, an
   outside page. Each is a link the reader chooses. */
export function Links({ children }: LinksProps) {
  return <div className="tools">{children}</div>
}
