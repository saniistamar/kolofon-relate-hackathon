import type { ReactNode } from "react"

export interface RowsProps {
  readonly items: ReadonlyArray<readonly [ReactNode, ReactNode]>
}

/* A short table of fields: the record's own values, label by label. */
export function Rows({ items }: RowsProps) {
  return (
    <dl>
      {items.map(([label, value], index) => (
        <div key={index}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}
