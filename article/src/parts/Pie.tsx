import { useQuestion } from "../data"
import { count } from "../display"

export interface PieProps {
  /** The baked question whose rows are drawn. */
  readonly query: string
  /** The column that names a slice. */
  readonly label: string
  /** The column that counts it. */
  readonly value: string
  /** The slice drawn in vermilion. */
  readonly red?: string
  /** Labels to leave out of the pie. */
  readonly omit?: readonly string[]
  /** Keep the first N slices only, so a drawing stays legible. */
  readonly limit?: number
  readonly aria: string
}

/* A pie, with its slices named beside it. The slices are tones of the
   page's ink, from the darkest for the largest to the lightest for the
   smallest, and one of them is vermilion: the slice that matters here. */

const INK = [0x21, 0x1e, 0x18] as const
const PAPER = [0xf5, 0xef, 0xe3] as const

/** A tone of the page's ink: 0 is the ink itself, 1 is the paper. */
function tone(t: number): string {
  const r = Math.round(INK[0] + (PAPER[0] - INK[0]) * t)
  const g = Math.round(INK[1] + (PAPER[1] - INK[1]) * t)
  const b = Math.round(INK[2] + (PAPER[2] - INK[2]) * t)
  return `rgb(${String(r)}, ${String(g)}, ${String(b)})`
}

/** One slice: a wedge from the centre, from one angle to the next. */
function wedge(from: number, to: number): string {
  const cx = 50
  const cy = 50
  const r = 49
  const x1 = cx + r * Math.cos(from)
  const y1 = cy + r * Math.sin(from)
  const x2 = cx + r * Math.cos(to)
  const y2 = cy + r * Math.sin(to)
  const large = to - from > Math.PI ? 1 : 0
  return `M${cx} ${cy} L${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`
}

export function Pie({ query, label, value, red, omit = [], limit, aria }: PieProps) {
  const rows = useQuestion(query).rows
  const items = rows
    .map((row) => [String(row[label] ?? ""), Number(row[value] ?? 0)] as const)
    .filter(([name]) => name.length > 0 && !omit.includes(name))
    .slice(0, limit)
  const total = items.reduce((sum, [, n]) => sum + n, 0)
  const colours = items.map(([name], index) =>
    name === red
      ? "var(--red)"
      : tone(items.length <= 1 ? 0.35 : 0.12 + 0.66 * (index / (items.length - 1))),
  )

  let angle = -Math.PI / 2
  const wedges = items.map(([, n], index) => {
    const from = angle
    const to = angle + (n / Math.max(1, total)) * Math.PI * 2
    angle = to
    if (items.length === 1) {
      return <circle key={index} cx="50" cy="50" r="49" fill={colours[index] ?? "var(--ink)"} />
    }
    return <path key={index} d={wedge(from, to)} fill={colours[index] ?? "var(--ink)"} />
  })

  return (
    <div className="pieRow">
      <svg className="pie" viewBox="0 0 100 100" role="img" aria-label={aria}>
        {wedges}
      </svg>
      <ul className="pieLegend">
        {items.map(([name, n], index) => (
          <li key={name}>
            <i style={{ background: colours[index] ?? "var(--ink)" }} />
            <span>{name}</span>
            <b>{count(n)}</b>
          </li>
        ))}
      </ul>
    </div>
  )
}
