import type { ReactNode } from "react"

export interface CardProps {
  readonly ref: string
  readonly title: ReactNode
  readonly sub: ReactNode
  readonly red?: boolean
}

/* One more record, with its shelfmark and the words the catalogue gives it. */
export function Card({ ref, title, sub, red = false }: CardProps) {
  return (
    <div className={`card${red ? " red" : ""}`}>
      <span className="ref">{ref}</span>
      <span className="ttl">{title}</span>
      <span className="sub">{sub}</span>
    </div>
  )
}
