import { useQuestion } from "../data"
import { count } from "../display"

export interface BarsProps {
  readonly query: string
  /** The column that labels a bar. */
  readonly label: string
  /** The column that counts it. */
  readonly value: string
  /** The label whose bar is drawn in vermilion, as the store keys it or as it is printed. */
  readonly red?: string
  /** A wider column, for labels that are sentences rather than words. */
  readonly wide?: boolean
  /** What to print for a label the store keeps as a key, such as a qid. */
  readonly names?: Readonly<Record<string, string>>
  /** Keep the first N bars only, so a drawing stays legible. */
  readonly limit?: number
}

/* Counts side by side, longest first as the question asked them. */
export function Bars({ query, label, value, red, wide = false, names, limit }: BarsProps) {
  const rows = useQuestion(query).rows
  const items = rows
    .map((row) => [String(row[label] ?? ""), Number(row[value] ?? 0)] as const)
    .filter(([name]) => name.length > 0)
    .slice(0, limit)
  const max = Math.max(1, ...items.map(([, n]) => n))
  return (
    <div className={`bars${wide ? " wide" : ""}`}>
      {items.map(([name, n]) => (
        <div key={name}>
          <span>{names?.[name] ?? name}</span>
          <b className={name === red || (names?.[name] ?? name) === red ? "red" : ""} style={{ width: `${(n / max) * 100}%` }} />
          <span>{count(n)}</span>
        </div>
      ))}
    </div>
  )
}
