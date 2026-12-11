/* The drawing of a graph, in columns.

   A port of the prototype's renderer: nodes sit in layers left to right,
   each column ordered by the mean position of its neighbours, and the
   edges are curves. A solid line is an archive field; a dotted red line
   is an inference. The caller names the nodes and the edges; this file
   only decides where they go. */

import type { ReactElement } from "react"

import { archiveOf, datasetKey } from "./display"

export interface GraphNode {
  readonly id: string
  /** The words printed on the node; the id when absent. */
  readonly text?: string
  readonly layer: number
  /** "red" rings a node in vermilion; "gift" rings a record as a gift. */
  readonly mark?: "red" | "gift"
  /** An outline with no fill: something asked for, and not held. */
  readonly ghost?: boolean
  /** A caption under the node. */
  readonly note?: string
  /** A second caption: the archive a record comes from. */
  readonly origin?: string
  /** A cloud of dots: this many records. */
  readonly cloud?: number
  readonly fill?: string
  readonly dim?: boolean
}

export interface GraphEdge {
  readonly from: string
  readonly to: string
  /** The words over the line, when the lines carry kinds. */
  readonly kind?: string
  readonly lead?: boolean
  readonly noArrow?: boolean
}

export interface GraphSpec {
  readonly nodes: readonly GraphNode[]
  readonly edges: readonly GraphEdge[]
  /** Print each edge kind, once, over its line. */
  readonly labelEdges?: boolean
  /** A broken line between two nodes, with words in the break. */
  readonly gap?: { readonly from: string; readonly to: string; readonly text: string }
  readonly legend?: boolean
  readonly aria?: string
}

interface Placed extends GraphNode {
  x: number
  y: number
  w: number
  h: number
}

export function graph(spec: GraphSpec): ReactElement {
  const VW = 420, padX = 8, padY = 12
  const nodes: Array<Placed> = spec.nodes.map((node) => ({ ...node, x: 0, y: 0, w: 0, h: 0 }))
  const by = new Map(nodes.map((node) => [node.id, node]))
  const layers = Math.max(...nodes.map((node) => node.layer)) + 1
  const cols: Array<Array<Placed>> = Array.from({ length: layers }, () => [])
  for (const node of nodes) cols[node.layer]?.push(node)

  for (const node of nodes) {
    if (node.cloud !== undefined) {
      node.w = 72
      node.h = 42
      continue
    }
    const text = [...(node.text ?? node.id)]
    node.w = Math.max(text.length * 6.6 + (node.id.startsWith("british-library:") ? 18 : 26), 44)
    node.h = 30
  }
  for (const node of nodes) {
    if (node.cloud !== undefined) continue
    node.h = node.text !== undefined && node.text.length > 0 && node.layer === 0 ? 24 : 30
  }

  const order = (li: number, lj: number): void => {
    const other = cols[lj] ?? []
    const column = cols[li] ?? []
    cols[li] = column
      .map((node, index) => {
        const places: Array<number> = []
        for (const edge of spec.edges) {
          if (edge.from === node.id && by.get(edge.to)?.layer === lj) places.push(other.indexOf(by.get(edge.to)!))
          if (edge.to === node.id && by.get(edge.from)?.layer === lj) places.push(other.indexOf(by.get(edge.from)!))
        }
        return { node, index, at: places.length > 0 ? places.reduce((a, b) => a + b, 0) / places.length : index }
      })
      .sort((a, b) => a.at - b.at || a.index - b.index)
      .map((x) => x.node)
  }
  for (let pass = 0; pass < 2; pass += 1) {
    for (let layer = 1; layer < layers; layer += 1) order(layer, layer - 1)
    for (let layer = layers - 2; layer >= 0; layer -= 1) order(layer, layer + 1)
  }

  const colW = cols.map((col) => col.reduce((widest, node) => Math.max(widest, node.w), 0))
  const sumW = colW.reduce((a, b) => a + b, 0)
  const labelW = spec.labelEdges
    ? Math.max(0, ...spec.edges.map((edge) => [...String(edge.kind ?? "")].length)) * 5.3 + 18
    : 0
  const gapW = spec.gap === undefined ? 0 : [...spec.gap.text].length * 5.2 + 30
  const gapX = Math.max(50, (VW - 2 * padX - sumW) / Math.max(1, layers - 1), labelW, gapW)
  const skip = spec.edges.some((edge) => (by.get(edge.to)?.layer ?? 0) - (by.get(edge.from)?.layer ?? 0) > 1)
  const back = spec.edges.some((edge) => (by.get(edge.to)?.layer ?? 0) <= (by.get(edge.from)?.layer ?? 0))
  const top = skip ? 40 : 6
  const bottom = back ? 46 : 6
  const crowd = Math.max(...cols.map((col) => col.length))
  const block = (node: Placed): number =>
    node.h + (node.note === undefined ? 0 : 12) + (node.origin === undefined ? 0 : 12) + (crowd > 7 ? 4 : 14)
  const rowsH = Math.max(...cols.map((col) => col.reduce((a, node) => a + block(node), 0)), 40)
  const height = padY + top + rowsH + bottom + padY

  const xs: Array<number> = []
  let x = padX
  for (let layer = 0; layer < layers; layer += 1) {
    xs[layer] = x
    x += (colW[layer] ?? 0) + gapX
  }
  for (const [layer, col] of cols.entries()) {
    const total = col.reduce((a, node) => a + block(node), 0)
    let y = padY + top + (rowsH - total) / 2
    for (const node of col) {
      node.x = (xs[layer] ?? 0) + (colW[layer] ?? 0) / 2
      node.y = y + node.h / 2
      y += block(node)
    }
  }

  /* A caption can be wider than the node it sits under. The outer columns
     get the room their captions need, so none of them is cut off. */
  const capW = (node: GraphNode): number =>
    Math.max(node.note === undefined ? 0 : node.note.length, node.origin === undefined ? 0 : node.origin.length) * 5.2
  const spill = (node: Placed): number => Math.max(0, capW(node) / 2 - node.w / 2)
  const left = Math.max(0, ...(cols[0] ?? []).map(spill))
  const right = Math.max(0, ...(cols[cols.length - 1] ?? []).map(spill))
  for (const node of nodes) node.x += left
  const width = 2 * padX + sumW + gapX * (layers - 1) + left + right

  const lines: Array<ReactElement> = []
  const heads: Array<ReactElement> = []
  const labels: Array<ReactElement> = []
  const printed = new Set<string>()
  let curve = 0
  for (const [index, edge] of spec.edges.entries()) {
    const a = by.get(edge.from)
    const b = by.get(edge.to)
    if (a === undefined || b === undefined) continue
    const lead = edge.lead === true
    let sx = 0, sy = 0, ex = 0, ey = 0, c1x = 0, c1y = 0, c2x = 0, c2y = 0
    if (b.layer > a.layer && b.layer === a.layer + 1) {
      sx = a.x + a.w / 2; sy = a.y; ex = b.x - b.w / 2 - 1.5; ey = b.y
      const dx = Math.max(16, (ex - sx) * 0.45)
      c1x = sx + dx; c1y = sy; c2x = ex - dx; c2y = ey
    } else if (b.layer > a.layer) {
      sx = a.x; sy = a.y - a.h / 2 - 2; ex = b.x; ey = b.y - b.h / 2 - 2
      c1x = sx; c1y = sy - top + 8; c2x = ex; c2y = ey - top + 8
    } else {
      sx = a.x; sy = a.y + a.h / 2 + 2; ex = b.x; ey = b.y + b.h / 2 + 2
      const depth = 28 + 16 * (curve % 2)
      curve += 1
      c1x = sx; c1y = sy + depth; c2x = ex; c2y = ey + depth
    }
    const d = `M${sx} ${sy} C${c1x} ${c1y} ${c2x} ${c2y} ${ex} ${ey}`
    lines.push(<path key={`l${index}`} className={`edge${lead ? " lead" : ""}`} d={d} />)
    if (edge.noArrow !== true) {
      const angle = (Math.atan2(ey - c2y, ex - c2x) * 180) / Math.PI
      heads.push(
        <path
          key={`h${index}`}
          className={`head${lead ? " lead" : ""}`}
          d="M0 0L-6.5 -3.2L-6.5 3.2Z"
          transform={`translate(${ex} ${ey}) rotate(${angle.toFixed(1)})`}
        />,
      )
    }
    if (spec.labelEdges === true && edge.kind !== undefined && !printed.has(edge.kind)) {
      printed.add(edge.kind)
      const mx = (sx + 3 * c1x + 3 * c2x + ex) / 8
      const my = (sy + 3 * c1y + 3 * c2y + ey) / 8
      labels.push(
        <text key={`e${index}`} className="elabel" x={mx.toFixed(1)} y={(my - 4).toFixed(1)} textAnchor="middle">
          {edge.kind}
        </text>,
      )
    }
  }
  if (spec.gap !== undefined) {
    const a = by.get(spec.gap.from)
    const b = by.get(spec.gap.to)
    if (a !== undefined && b !== undefined) {
      const x1 = a.x + a.w / 2 + 5
      const x2 = b.x - b.w / 2 - 5
      const y = (a.y + b.y) / 2
      const mid = (x1 + x2) / 2
      const breach = Math.min(50, (x2 - x1) * 0.42)
      lines.push(<path key="gap1" className="edge gap" d={`M${x1} ${y} H${(mid - breach).toFixed(1)}`} />)
      lines.push(<path key="gap2" className="edge gap" d={`M${(mid + breach).toFixed(1)} ${y} H${x2}`} />)
      labels.push(
        <text key="gaptext" className="elabel" x={mid.toFixed(1)} y={(y + 3.5).toFixed(1)} textAnchor="middle">
          {spec.gap.text}
        </text>,
      )
    }
  }

  const bodies: Array<ReactElement> = []
  for (const [index, node] of nodes.entries()) {
    const ghost = node.ghost === true
    const red = node.mark === "red" || node.mark === "gift"
    const stroke = red || ghost ? "var(--red)" : "#211e18"
    const fill = ghost ? "none" : node.fill ?? (node.layer === 0 ? "#f3e8d0" : "#f5efe3")
    const dash = ghost ? "5 4" : undefined
    const width = red ? 1.6 : 1.1
    if (node.cloud !== undefined) {
      const per = 16, r = 2.1, step = 6.4
      const rows = Math.ceil(node.cloud / per)
      const x0 = node.x - node.w / 2 + 4
      const y0 = node.y - ((rows - 1) * step) / 2
      const dots: Array<ReactElement> = []
      for (let i = 0; i < node.cloud; i += 1) {
        dots.push(
          <circle
            key={i}
            cx={(x0 + (i % per) * step).toFixed(1)}
            cy={(y0 + Math.floor(i / per) * step).toFixed(1)}
            r={r}
          />,
        )
      }
      bodies.push(
        <g key={`n${index}`} className="cloud" fill={red ? "var(--red)" : "#211e18"}>
          {dots}
        </g>,
      )
      continue
    }
    const shape = node.layer === 0
      ? <rect
          x={(node.x - node.w / 2).toFixed(1)}
          y={(node.y - node.h / 2).toFixed(1)}
          width={node.w.toFixed(1)}
          height={node.h}
          rx={3}
          fill={fill}
          stroke={stroke}
          strokeWidth={width}
          strokeDasharray={dash}
        />
      : <ellipse
          cx={node.x.toFixed(1)}
          cy={node.y.toFixed(1)}
          rx={(node.w / 2).toFixed(1)}
          ry={node.h / 2}
          fill={fill}
          stroke={stroke}
          strokeWidth={width}
          strokeDasharray={dash}
        />
    const ink = node.fill === "#211e18" ? "#f5efe3" : ghost || node.dim === true ? "#8a8172" : "#211e18"
    bodies.push(
      <g key={`n${index}`}>
        {shape}
        <text
          className={node.layer === 0 ? "rec" : "nam"}
          x={node.x.toFixed(1)}
          y={(node.y + 4).toFixed(1)}
          textAnchor="middle"
          style={{ fill: ink }}
        >
          {node.text ?? node.id}
        </text>
        {node.note === undefined ? null : (
          <text className="cap" x={node.x.toFixed(1)} y={(node.y + node.h / 2 + 11).toFixed(1)} textAnchor="middle">
            {node.note}
          </text>
        )}
        {node.origin === undefined ? null : (
          <text
            className="cap"
            x={node.x.toFixed(1)}
            y={(node.y + node.h / 2 + (node.note === undefined ? 11 : 23)).toFixed(1)}
            textAnchor="middle"
          >
            {node.origin}
          </text>
        )}
      </g>,
    )
  }

  const legend = spec.legend === true
    ? (
      <div className="glegend">
        <span><i />an archive field</span>
        <span><i className="lead" />an inference, a lead</span>
      </div>
    )
    : null

  return (
    <>
      <svg
        className="graph"
        viewBox={`0 0 ${width.toFixed(0)} ${height.toFixed(0)}`}
        role="img"
        aria-label={spec.aria ?? "a graph"}
      >
        {lines}
        {heads}
        {labels}
        {bodies}
      </svg>
      {legend}
    </>
  )
}

/** A record's short name: the shelfmark without its dataset prefix. */
export function shortName(record: string): string {
  const key = datasetKey(record)
  return key === "" ? record : record.slice(key.length + 1)
}

/** A record's node: the name a reader knows, and the archive it came
    from. A record with no archive of its own gets no caption. */
export function recordOf(record: string): { readonly id: string; readonly origin?: string } {
  const origin = archiveOf(record)
  return { id: shortName(record), ...(origin.length > 0 ? { origin } : {}) }
}
