import type { ReactNode } from "react"

export interface Side {
  readonly ref: string
  readonly title: ReactNode
  readonly small: ReactNode
}

export interface PairProps {
  readonly label: string
  readonly left: Side
  readonly right: Side
  readonly rule: readonly [string, string]
  readonly why: ReactNode
}

/* Two things, and what joins them: the designer's `compare` shape, two
   shelfmarks under one red rule. */
export function Pair({ label, left, right, rule, why }: PairProps) {
  return (
    <div className="pair">
      <p className="subhead">{label}</p>
      <div className="top">
        <div className="side"><b>{left.ref}</b><i>{left.title}</i><small>{left.small}</small></div>
        <div className="side right"><b>{right.ref}</b><i>{right.title}</i><small>{right.small}</small></div>
      </div>
      <div className="rule"><span>{rule[0]}</span><span>{rule[1]}</span></div>
      <p className="why">{why}</p>
    </div>
  )
}
