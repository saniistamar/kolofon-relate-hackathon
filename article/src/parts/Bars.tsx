import { useQuestion } from "../data"

export interface BarsProps {
  readonly query: string
  /** The column that labels a bar. */
  readonly label: string
  /** The column that counts it. */
  readonly value: string
  /** The label whose bar is drawn in vermilion. */
  readonly red?: string
}

/* Counts side by side, longest first as the question asked them. */
export function Bars({ query, label, value, red }: BarsProps) {
  const rows = useQuestion(query).rows
  const items = rows
    .map((row) => [String(row[label] ?? ""), Number(row[value] ?? 0)] as const)
    .filter(([name]) => name.length > 0)
  const max = Math.max(1, ...items.map(([, n]) => n))
  return (
    <div className="bars">
      {items.map(([name, n]) => (
        <div key={name}>
          <span>{name}</span>
          <b className={name === red ? "red" : ""} style={{ width: `${(n / max) * 100}%` }} />
          <span>{n}</span>
        </div>
      ))}
    </div>
  )
}
