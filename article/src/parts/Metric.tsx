import type { ReactNode } from "react"

export interface MetricProps {
  /** What the number counts, in words. */
  readonly of: ReactNode
  readonly children: ReactNode
}

/* One number, large, with the rule it was counted under. The number is a
   child, so it comes from the bake, never from this file. */
export function Metric({ of, children }: MetricProps) {
  return (
    <div className="metric">
      {children}
      <small>{of}</small>
    </div>
  )
}
