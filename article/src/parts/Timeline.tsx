import type { ReactNode } from "react"

/* A line of dates: each <li> carries its own year and words. */
export function Timeline({ children }: { readonly children?: ReactNode }) {
  return <ol className="timeline">{children}</ol>
}
