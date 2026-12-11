/**
 * The explorer's runtime: the team's instrument on the store (kolofon/004
 * D5, D8). It opens the Relate engine in the page, loads the store's
 * rows into it — the rows ride beside the page as a compressed asset,
 * not inline — and lets a person walk the vault: search any node,
 * grow one hop from a selection, read the evidence on every relation,
 * filter what the desk draws with the lens by label, and find the
 * path between two nodes.
 *
 * The query book rides beside the page too (step 3.3): the forty named
 * queries' baked results, read without a round trip to the engine, in
 * a picker by act with each result in its shape and the statement that
 * produced it. The statement box below it runs a statement against the
 * live store, read-only: the page refuses a write, a statement the
 * declared model does not hold, and a statement without its LIMIT,
 * and prints the engine's refusal when the engine refuses.
 *
 * Moved from src/diorama/page/main.ts (kolofon/003), which the one-file
 * diorama carried. The engine answers the search, the counts and the
 * path; the desk draws from the pool — the same rows the payload hands
 * the engine (kolofon/003 D2). The labels and the relation types in
 * the lens come from the declared model, and a name the model does not
 * declare is refused before it reaches a statement.
 */
import init, { RelateDb } from "@relate/relate-wasm"
import { parseEnvelope, type Envelope, type SuccessEnvelope } from "@relate/relate-wasm/envelope.js"
import relateWasmUrl from "@relate/relate-wasm/relate_bg.wasm?url"
import "./style.css"

interface Props {
  readonly [key: string]: string | number | boolean | null
}

interface PayloadLabel {
  readonly label: string
  readonly description: string
}

interface PayloadRelationType {
  readonly type: string
  readonly from: string
  readonly to: string
  readonly description: string
}

interface Payload {
  readonly meta: {
    readonly name: string
    readonly digest: string
    readonly rows: number
    readonly nodes: number
    readonly relations: number
    readonly model: {
      readonly labels: ReadonlyArray<PayloadLabel>
      readonly relations: ReadonlyArray<PayloadRelationType>
    }
    readonly seed: { readonly label: string; readonly name: string }
  }
  readonly nodes: ReadonlyArray<{
    readonly label: string
    readonly name: string
    readonly props: Props
  }>
  readonly relations: ReadonlyArray<{
    readonly type: string
    readonly fromLabel: string
    readonly from: string
    readonly toLabel: string
    readonly to: string
    readonly props: Props
  }>
}

/* --- the desk's constants --------------------------------------------- */

/** Neighbours shown per relation type in the card, per page. */
const TYPE_CAP = 40
/** Above this many drawn nodes the force layout stands still. */
const SIM_CAP = 400
/** Above this many drawn relations the desk skips the lines, in words. */
const EDGE_DRAW_CAP = 3000
/** Above this many drawn nodes the desk skips canvas labels. */
const LABEL_CAP = 2000
/** The longest chain the path finder asks for; the panel names it. */
const PATH_BOUND = 6
const SEARCH_LIMIT = 25
const SEARCH_DEBOUNCE = 220

/**
 * Provenance, in five classes the lens can hold. Four ride `origin`;
 * the resolution leads carry `heuristic` instead; layer 0's rows and
 * the interpretations carry neither.
 */
const PROVENANCE = ["native", "inferred", "decided", "resolved", "structural"] as const
type Provenance = (typeof PROVENANCE)[number]

/** One stamp colour per declared label; the chips carry the same ink. */
const LABEL_COLOURS: Readonly<Record<string, string>> = {
  Record: "#1b1c1e",
  Name: "#8a6d3b",
  Page: "#35707e",
  Colophon: "#7a4a5e",
  Publication: "#3b5f92",
  Mention: "#94572b",
  Term: "#5d5470",
  Dataset: "#4a7a5e",
  Table: "#56636a"
}
const FALLBACK_COLOUR = "#5b6066"
const labelColour = (label: string): string => LABEL_COLOURS[label] ?? FALLBACK_COLOUR

/* --- small helpers ------------------------------------------------------ */

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T

const fmt = (n: number): string => n.toLocaleString("en-GB")

const truncated = (text: string, len: number): string =>
  text.length > len ? text.slice(0, len - 1) + "…" : text

/* --- the engine --------------------------------------------------------- */

let engine: RelateDb | undefined

interface Answer {
  columns: ReadonlyArray<string>
  rows: ReadonlyArray<Record<string, unknown>>
  error: string | null
}

/** One statement, the engine's own envelope, the rows as objects. */
function ask(statement: string, params?: Record<string, unknown>): Answer {
  if (engine === undefined) throw new Error("the engine is not open")
  const envelope = parseEnvelope(
    engine.execute(statement, params === undefined ? null : JSON.stringify(params))
  )
  if (envelope.error !== null && envelope.error !== undefined) {
    return { columns: [], rows: [], error: String(envelope.error) }
  }
  return { columns: envelope.columns, rows: envelope.rows as ReadonlyArray<Record<string, unknown>>, error: null }
}

/** The rows into the engine: nodes by label, then relations by shape.
 *  One declared type may carry two endpoint shapes (READ_FROM: Record
 *  to Table, Page to Table), so the shapes group on the whole triple. */
async function loadRows(payload: Payload): Promise<void> {
  if (engine === undefined) throw new Error("the engine is not open")
  const nodesByLabel = new Map<string, Array<Payload["nodes"][number]>>()
  for (const node of payload.nodes) {
    const list = nodesByLabel.get(node.label) ?? []
    list.push(node)
    nodesByLabel.set(node.label, list)
  }
  for (const [label, rows] of nodesByLabel) {
    const keys = new Set<string>()
    for (const row of rows) for (const key of Object.keys(row.props)) keys.add(key)
    const fields = [...keys].map((key) => `${key}: row.p.${key}`).join(", ")
    const statement = `UNWIND $rows AS row CREATE (:${label} {name: row.name${fields === "" ? "" : ", " + fields}})`
    for (let i = 0; i < rows.length; i += 2000) {
      engine.execute(
        statement,
        JSON.stringify({ rows: rows.slice(i, i + 2000).map((row) => ({ name: row.name, p: row.props })) })
      )
    }
  }
  const shapes = new Map<string, {
    type: string
    from: string
    to: string
    rows: Array<Payload["relations"][number]>
  }>()
  for (const relation of payload.relations) {
    const shapeKey = `${relation.type}\u0000${relation.fromLabel}\u0000${relation.toLabel}`
    const shape = shapes.get(shapeKey) ?? {
      type: relation.type,
      from: relation.fromLabel,
      to: relation.toLabel,
      rows: []
    }
    shape.rows.push(relation)
    shapes.set(shapeKey, shape)
  }
  for (const shape of shapes.values()) {
    const keys = new Set<string>()
    for (const row of shape.rows) for (const key of Object.keys(row.props)) keys.add(key)
    const fields = [...keys].map((key) => `${key}: row.p.${key}`).join(", ")
    const statement =
      `UNWIND $rows AS row MATCH (a:${shape.from} {name: row.s}) MATCH (b:${shape.to} {name: row.t}) ` +
      `CREATE (a)-[:${shape.type}${fields === "" ? "" : " {" + fields + "}"}]->(b)`
    for (let i = 0; i < shape.rows.length; i += 2000) {
      engine.execute(
        statement,
        JSON.stringify({
          rows: shape.rows.slice(i, i + 2000).map((row) => ({ s: row.from, t: row.to, p: row.props }))
        })
      )
    }
  }
}

/* --- the statements ------------------------------------------------------ */
/* Labels and relation types are inlined into the statement text: the
   engine refuses a parameter where a label name belongs. Every label
   and type passes through the declared model first, so a statement can
   only name what ontology.yaml declares. */

let declaredLabels: ReadonlySet<string> = new Set()
/** The declared relation types, for the statement box's lint. */
let declaredTypes: ReadonlySet<string> = new Set()

const isDeclaredLabel = (label: string): boolean => declaredLabels.has(label)

const SEARCH_STATEMENT =
  "MATCH (n) WHERE lower(n.name) CONTAINS lower($q) " +
  "OPTIONAL MATCH (n)-[r]-() " +
  `RETURN labels(n)[0] AS l, n.name AS name, count(r) AS deg ORDER BY deg DESC, name LIMIT ${SEARCH_LIMIT}`

const LABEL_COUNTS_STATEMENT = "MATCH (n) RETURN labels(n)[0] AS l, count(*) AS c ORDER BY l"
const TYPE_COUNTS_STATEMENT = "MATCH ()-[r]->() RETURN type(r) AS t, count(*) AS c ORDER BY t"
const PROVENANCE_COUNTS_STATEMENT =
  "MATCH ()-[r]->() RETURN coalesce(r.origin, CASE WHEN r.heuristic IS NULL THEN 'structural' " +
  "ELSE 'resolved' END) AS o, count(*) AS c ORDER BY o"

const pathStatement = (aLabel: string, bLabel: string): string =>
  `MATCH p = shortestPath((a:${aLabel} {name: $a})-[*..${PATH_BOUND}]-(b:${bLabel} {name: $b})) ` +
  "RETURN [n IN nodes(p) | labels(n)[0]] AS labels, [n IN nodes(p) | n.name] AS names, " +
  "[r IN relationships(p) | type(r)] AS types, " +
  "[r IN relationships(p) | labels(startNode(r))[0]] AS slabs, " +
  "[r IN relationships(p) | startNode(r).name] AS snames, " +
  "[r IN relationships(p) | endNode(r).name] AS enames, " +
  "[r IN relationships(p) | properties(r)] AS evidence, length(p) AS hops"

/* --- the graph ----------------------------------------------------------- */

interface GNode {
  label: string
  name: string
  props: Props
  x: number
  y: number
  homeX: number
  homeY: number
  vx: number
  vy: number
  degree: number
  fixed: boolean
}

interface GEdge {
  type: string
  fromLabel: string
  from: string
  toLabel: string
  to: string
  props: Props
}

const nodes = new Map<string, GNode>()
const edges: GEdge[] = []
const edgeIndex = new Map<string, Array<GEdge>>() // pair + type → the relations on that line
const incident = new Map<string, Array<GEdge>>() // node key → the relations that touch it
/**
 * The whole vault sits in these maps from boot: the pool is the same
 * rows the payload hands the engine, and the desk draws from the pool.
 * The engine still answers the search, the path and the store's
 * counts; nothing else writes a number the engine did not give.
 */

/**
 * The evidence's read chain: which Record a Mention sits in, which
 * string a Mention holds, and the colophon text behind a Record's
 * colophon field — the one field whose text the store carries, so the
 * one place the page can draw a mark. The other fields' text stays in
 * the datasets; the panel says so in words.
 */
const mentionRecord = new Map<string, string>() // Mention key → Record key
const mentionString = new Map<string, string>() // Mention key → the string it holds
const recordColophon = new Map<string, string>() // Record key → text_as_written

/**
 * The selected nodes. The desk holds exactly their one hop: each
 * selected node, plus the far end of every visible relation that
 * touches it. With nothing selected, the desk holds nothing. The rail
 * lists them; clicking one there takes it off.
 */
const selection = new Set<string>()
/** Nodes the force layout has moved; they go home when the selection empties. */
const arranged = new Set<string>()
/** Per node, per relation type: how many rows the card currently shows. */
const paged = new Map<string, Map<string, number>>()

const keyOf = (label: string, name: string): string => `${label}\u0000${name}`
const dirKey = (e: GEdge): string =>
  `${e.fromLabel}\u0000${e.from}\u0000${e.type}\u0000${e.toLabel}\u0000${e.to}`
const pairKey = (e: GEdge): string => {
  const a = `${e.fromLabel}\u0000${e.from}`
  const b = `${e.toLabel}\u0000${e.to}`
  return a < b ? `${a}\u0000${e.type}\u0000${b}` : `${b}\u0000${e.type}\u0000${a}`
}

const nodeAt = (label: string, name: string): GNode | undefined => nodes.get(keyOf(label, name))

/**
 * The pool from the payload: one node per row, one relation per row,
 * the indexes the desk reads, and a home position for every node — a
 * degree-ordered phyllotaxis disc, deterministic, no simulation. The
 * disc is the resting view; the force layout only ever arranges a
 * selection's one hop, and its nodes go home when the selection
 * empties.
 */
function buildPool(payload: Payload): void {
  // Degrees first: one pass over the store's relations.
  const degree = new Map<string, number>()
  for (const r of payload.relations) {
    const fk = keyOf(r.fromLabel, r.from)
    const tk = keyOf(r.toLabel, r.to)
    degree.set(fk, (degree.get(fk) ?? 0) + 1)
    degree.set(tk, (degree.get(tk) ?? 0) + 1)
  }
  // Nodes: the highest degree at the disc's centre.
  const ordered = [...payload.nodes].sort((a, b) =>
    (degree.get(keyOf(b.label, b.name)) ?? 0) - (degree.get(keyOf(a.label, a.name)) ?? 0) ||
    (a.label + a.name < b.label + b.name ? -1 : 1)
  )
  const GOLDEN = 2.399963229728653
  const C = 11
  for (let i = 0; i < ordered.length; i++) {
    const row = ordered[i]!
    const r = C * Math.sqrt(i)
    const t = i * GOLDEN
    const k = keyOf(row.label, row.name)
    nodes.set(k, {
      label: row.label,
      name: row.name,
      props: row.props,
      x: Math.cos(t) * r,
      y: Math.sin(t) * r,
      homeX: 0,
      homeY: 0,
      vx: 0,
      vy: 0,
      degree: degree.get(k) ?? 0,
      fixed: false
    })
  }
  for (const n of nodes.values()) {
    n.homeX = n.x
    n.homeY = n.y
  }
  // Relations, with both indexes. Same-key relations (one store row
  // per relation, even when a pair shares a type) all enter: every
  // relation's evidence stays reachable. The draw dedupes lines per
  // pair and type.
  for (const r of payload.relations) {
    const edge: GEdge = {
      type: r.type,
      fromLabel: r.fromLabel,
      from: r.from,
      toLabel: r.toLabel,
      to: r.to,
      props: r.props
    }
    edges.push(edge)
    const pk = pairKey(edge)
    const list = edgeIndex.get(pk) ?? []
    list.push(edge)
    edgeIndex.set(pk, list)
    for (const end of [keyOf(edge.fromLabel, edge.from), keyOf(edge.toLabel, edge.to)]) {
      const ilist = incident.get(end) ?? []
      ilist.push(edge)
      incident.set(end, ilist)
    }
    // The read chain's indexes, one pass while the relations come in.
    if (edge.type === "MENTIONS") {
      mentionRecord.set(keyOf(edge.toLabel, edge.to), keyOf(edge.fromLabel, edge.from))
    } else if (edge.type === "HAS_STRING") {
      mentionString.set(keyOf(edge.fromLabel, edge.from), edge.to)
    } else if (edge.type === "HAS_COLOPHON") {
      const text = nodes.get(keyOf(edge.toLabel, edge.to))?.props["text_as_written"]
      if (typeof text === "string") recordColophon.set(keyOf(edge.fromLabel, edge.from), text)
    }
  }
}

const originOf = (props: Props): Provenance => {
  const v = props["origin"]
  if (typeof v === "string" && (PROVENANCE as ReadonlyArray<string>).includes(v)) {
    return v as Provenance
  }
  return typeof props["heuristic"] === "string" ? "resolved" : "structural"
}

/** The provenance in words, per class: what the page claims, no more. */
const provenanceWords = (edge: GEdge): string => {
  const field = String(edge.props["field"] ?? "")
  const withField = field !== "" ? ` — ${field}` : ""
  switch (originOf(edge.props)) {
    case "native":
      return `stated by a column${withField}`
    case "decided":
      return `stated by a decision${withField}`
    case "inferred":
      return `read from the prose${withField}`
    case "resolved":
      return `a resolution lead — heuristic ${String(edge.props["heuristic"] ?? "")}`
    case "structural":
      return edge.type === "INTERPRETED_AS"
        ? "an interpretation at a mention"
        : "the store's own rows — no column states this relation"
  }
}

/* --- the lens: filters ----------------------------------------------------- */

const filterState: {
  labels: Set<string>
  types: Set<string>
  origins: Set<string>
} = {
  labels: new Set(),
  types: new Set(),
  origins: new Set()
}

const storeCounts: {
  labels: Map<string, number>
  types: Map<string, number>
  origins: Map<string, number>
} = {
  labels: new Map(),
  types: new Map(),
  origins: new Map()
}

const passesLabel = (n: GNode): boolean => filterState.labels.has(n.label)

const passesEdge = (e: GEdge): boolean =>
  filterState.types.has(e.type) && filterState.origins.has(originOf(e.props))

/** The drawn set: exactly one hop from the selection — each selected
 * node, plus the far end of every visible relation that touches it,
 * per relation type at the card's page. Nothing selected, nothing
 * drawn; the path's chain stays while it is active. Cached; every
 * state change calls invalidateDrawn(). */
let drawnCache: { nodes: Array<GNode>; edges: Array<GEdge> } | undefined

function invalidateDrawn(): void {
  drawnCache = undefined
}

function drawnState(): { nodes: Array<GNode>; edges: Array<GEdge> } {
  if (drawnCache !== undefined) return drawnCache
  const nodeKeys = new Set<string>()
  const edgeSeen = new Set<GEdge>()
  const liveEdges: Array<GEdge> = []
  const pushEdge = (e: GEdge, a: GNode, b: GNode): void => {
    nodeKeys.add(keyOf(a.label, a.name))
    nodeKeys.add(keyOf(b.label, b.name))
    if (!edgeSeen.has(e)) {
      edgeSeen.add(e)
      liveEdges.push(e)
    }
  }
  for (const k of selection) {
    const n = nodes.get(k)
    if (n === undefined) continue
    nodeKeys.add(k)
    // One hop, per relation type, at the card's page: the desk shows
    // the slice the card shows.
    const groups = new Map<string, Array<GEdge>>()
    for (const e of incident.get(k) ?? []) {
      if (!passesEdge(e)) continue
      const a = nodeAt(e.fromLabel, e.from)
      const b = nodeAt(e.toLabel, e.to)
      if (a === undefined || b === undefined) continue
      if (!passesLabel(a) || !passesLabel(b)) continue
      const list = groups.get(e.type)
      if (list === undefined) groups.set(e.type, [e])
      else list.push(e)
    }
    const pages = paged.get(k)
    for (const [type, list] of groups) {
      const shown = Math.min(pages?.get(type) ?? TYPE_CAP, list.length)
      const sorted = [...list].sort((x, y) =>
        String(x.props["field"] ?? "").localeCompare(String(y.props["field"] ?? ""))
      )
      for (const e of sorted.slice(0, shown)) {
        const a = nodeAt(e.fromLabel, e.from)
        const b = nodeAt(e.toLabel, e.to)
        if (a === undefined || b === undefined) continue
        pushEdge(e, a, b)
      }
    }
  }
  if (pathState !== null) {
    for (const k of pathState.nodeKeys) {
      if (nodes.has(k)) nodeKeys.add(k)
    }
    for (const pk of pathState.pairTypes) {
      for (const e of edgeIndex.get(pk) ?? []) {
        const a = nodeAt(e.fromLabel, e.from)
        const b = nodeAt(e.toLabel, e.to)
        if (a === undefined || b === undefined) continue
        pushEdge(e, a, b)
      }
    }
  }
  const liveNodes: Array<GNode> = []
  for (const k of nodeKeys) {
    const n = nodes.get(k)
    if (n !== undefined) liveNodes.push(n)
  }
  drawnCache = { nodes: liveNodes, edges: liveEdges }
  return drawnCache
}

/* --- the view: camera, canvas ---------------------------------------------- */

const cam = { x: 0, y: 0, k: 1 }

let canvasWidth = 0
let canvasHeight = 0

const toScreenX = (gx: number): number => (gx - cam.x) * cam.k + canvasWidth / 2
const toScreenY = (gy: number): number => (gy - cam.y) * cam.k + canvasHeight / 2

function resizeCanvas(): void {
  const canvas = $<HTMLCanvasElement>("graph-canvas")
  const wrap = canvas.parentElement as HTMLElement
  const ratio = window.devicePixelRatio || 1
  canvasWidth = wrap.clientWidth
  canvasHeight = wrap.clientHeight
  canvas.width = Math.max(1, Math.round(canvasWidth * ratio))
  canvas.height = Math.max(1, Math.round(canvasHeight * ratio))
  const ctx = canvas.getContext("2d")
  if (ctx !== null) ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
}

function fitView(points?: ReadonlyArray<GNode>): void {
  const pts = points ?? drawnState().nodes
  if (pts.length === 0) {
    cam.x = 0
    cam.y = 0
    cam.k = 1
    startLoop()
    return
  }
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  for (const p of pts) {
    minX = Math.min(minX, p.x)
    maxX = Math.max(maxX, p.x)
    minY = Math.min(minY, p.y)
    maxY = Math.max(maxY, p.y)
  }
  const pad = 90
  const w = Math.max(1, maxX - minX + pad * 2)
  const h = Math.max(1, maxY - minY + pad * 2)
  cam.x = (minX + maxX) / 2
  cam.y = (minY + maxY) / 2
  cam.k = Math.min(4, Math.max(0.06, Math.min(canvasWidth / w, canvasHeight / h)))
  startLoop()
}

/* --- the force layout -------------------------------------------------------- */

const sim = { alpha: 0 }
let rafId: number | null = null
let needsRedraw = true

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches

function radiusOf(n: GNode): number {
  return 5 + Math.min(12, Math.sqrt(Math.max(0, n.degree)) * 1.5)
}

/** Nodes the layout has moved go home when they leave the desk. */
function sendHome(k: string): void {
  const n = nodes.get(k)
  if (n === undefined) return
  n.x = n.homeX
  n.y = n.homeY
  n.vx = 0
  n.vy = 0
}

function syncArranged(): void {
  const drawn = new Set(drawnState().nodes)
  for (const k of [...arranged]) {
    const n = nodes.get(k)
    if (n === undefined || !drawn.has(n)) {
      sendHome(k)
      arranged.delete(k)
    }
  }
}

function reheat(alpha = 0.8): void {
  // Above the layout budget the desk stands at its home positions: the
  // disc needs no simulation, and the HUD says why nothing moves.
  if (drawnState().nodes.length > SIM_CAP) {
    syncArranged()
    sim.alpha = 0
    startLoop()
    return
  }
  sim.alpha = Math.max(sim.alpha, reducedMotion() ? 0 : alpha)
  if (reducedMotion()) settleNow()
  startLoop()
}

/** The reduced-motion path: run the layout to rest in one go. */
function settleNow(): void {
  for (let i = 0; i < 320 && sim.alpha > 0.02; i++) tick()
  sim.alpha = 0
}

function activeNodes(): Array<GNode> {
  const drawn = drawnState().nodes
  return drawn.length <= SIM_CAP ? drawn : []
}

function tick(): void {
  const act = activeNodes()
  const alpha = sim.alpha
  // Pairwise collision and repulsion.
  for (let i = 0; i < act.length; i++) {
    const a = act[i]!
    for (let j = i + 1; j < act.length; j++) {
      const b = act[j]!
      let dx = b.x - a.x
      let dy = b.y - a.y
      let d2 = dx * dx + dy * dy
      if (d2 === 0) {
        dx = Math.random() - 0.5
        dy = Math.random() - 0.5
        d2 = dx * dx + dy * dy + 0.01
      }
      const d = Math.sqrt(d2)
      const min = radiusOf(a) + radiusOf(b) + 16
      if (d < min) {
        const push = ((min - d) / d) * 0.32
        const fx = dx * push
        const fy = dy * push
        a.vx -= fx
        a.vy -= fy
        b.vx += fx
        b.vy += fy
      } else if (d < 420) {
        const rep = (240 / d2) * 8
        const fx = (dx / d) * rep
        const fy = (dy / d) * rep
        a.vx -= fx
        a.vy -= fy
        b.vx += fx
        b.vy += fy
      }
    }
  }
  // Springs along the drawn lines.
  const seen = new Set<string>()
  for (const e of drawnState().edges) {
    const pk = pairKey(e)
    if (seen.has(pk)) continue
    seen.add(pk)
    const a = nodeAt(e.fromLabel, e.from)
    const b = nodeAt(e.toLabel, e.to)
    if (a === undefined || b === undefined) continue
    const dx = b.x - a.x
    const dy = b.y - a.y
    const d = Math.max(1, Math.hypot(dx, dy))
    const k = (d - 96) * 0.015
    const fx = (dx / d) * k
    const fy = (dy / d) * k
    a.vx += fx
    a.vy += fy
    b.vx -= fx
    b.vy -= fy
  }
  // A weak pull toward the middle of the graph space.
  for (const n of act) {
    n.vx += -n.x * 0.004
    n.vy += -n.y * 0.004
  }
  // Integrate. The focus stays where it was pinned.
  for (const n of act) {
    if (n.fixed) {
      n.vx = 0
      n.vy = 0
      continue
    }
    n.vx *= 0.84
    n.vy *= 0.84
    const speed = Math.hypot(n.vx, n.vy)
    if (speed > 36) {
      n.vx = (n.vx / speed) * 36
      n.vy = (n.vy / speed) * 36
    }
    n.x += n.vx * alpha
    n.y += n.vy * alpha
    arranged.add(keyOf(n.label, n.name))
  }
  sim.alpha = alpha * 0.982
  if (sim.alpha < 0.02) sim.alpha = 0
}

function startLoop(): void {
  needsRedraw = true
  if (rafId === null) rafId = requestAnimationFrame(frame)
}

function frame(): void {
  rafId = null
  if (sim.alpha > 0) tick()
  if (sim.alpha > 0 || needsRedraw) {
    draw()
    needsRedraw = false
    if (sim.alpha > 0) rafId = requestAnimationFrame(frame)
  }
}

/* --- the drawing --------------------------------------------------------- */

const EDGE_STYLES: Readonly<Record<Provenance, { colour: string; dash: Array<number> | null }>> = {
  native: { colour: "#b9bcbb", dash: null },
  inferred: { colour: "#3b5f92", dash: [5, 4] },
  decided: { colour: "#6a6255", dash: null },
  resolved: { colour: "#8a8273", dash: [2, 3] },
  structural: { colour: "#c8cac9", dash: null }
}

let pathState: { nodeKeys: Set<string>; pairTypes: Set<string> } | null = null

function draw(): void {
  const canvas = $<HTMLCanvasElement>("graph-canvas")
  const ctx = canvas.getContext("2d")
  if (ctx === null) return
  ctx.clearRect(0, 0, canvasWidth, canvasHeight)
  const state = drawnState()
  const drawnKeys = new Set(state.nodes.map((n) => keyOf(n.label, n.name)))
  // Above the line budget the desk draws the nodes and says so; the
  // lens or the zoom brings the lines back.
  const skipEdges = state.edges.length > EDGE_DRAW_CAP

  // Lines first, one per pair and type; a path wears vermilion, the
  // rest dim when a path is on the desk.
  if (!skipEdges) {
    const seen = new Set<string>()
    for (const e of state.edges) {
      const pk = pairKey(e)
      if (seen.has(pk)) continue
      seen.add(pk)
      const a = nodeAt(e.fromLabel, e.from)
      const b = nodeAt(e.toLabel, e.to)
      if (a === undefined || b === undefined) continue
      if (!drawnKeys.has(keyOf(a.label, a.name)) || !drawnKeys.has(keyOf(b.label, b.name))) continue
      const onPath = pathState !== null && pathState.pairTypes.has(pk)
      const style = EDGE_STYLES[originOf(e.props)]
      ctx.beginPath()
      ctx.setLineDash(onPath ? [] : style.dash ?? [])
      ctx.strokeStyle = onPath ? "#b3402a" : style.colour
      ctx.globalAlpha = pathState !== null && !onPath ? 0.16 : 1
      ctx.lineWidth = onPath ? 2.4 : 1
      ctx.moveTo(toScreenX(a.x), toScreenY(a.y))
      ctx.lineTo(toScreenX(b.x), toScreenY(b.y))
      ctx.stroke()
    }
    ctx.setLineDash([])
    ctx.globalAlpha = 1
  }

  // Nodes, biggest last so the hubs read over their neighbours. Above
  // the flat threshold every unselected node is a 3px square of its
  // stamp — 239,162 arcs do not fit a frame.
  const flat = state.nodes.length > 5000
  const ordered = [...state.nodes].sort((a, b) => a.degree - b.degree)
  for (const n of ordered) {
    const k = keyOf(n.label, n.name)
    const x = toScreenX(n.x)
    const y = toScreenY(n.y)
    if (x < -30 || y < -30 || x > canvasWidth + 30 || y > canvasHeight + 30) continue
    const r = Math.max(2.5, radiusOf(n) * cam.k)
    const isSelected = selection.has(k)
    const onPath = pathState !== null && pathState.nodeKeys.has(k)
    ctx.globalAlpha = pathState !== null && !onPath && !isSelected ? 0.22 : 1
    if (flat && !isSelected && !onPath) {
      ctx.fillStyle = labelColour(n.label)
      ctx.fillRect(x - 1.5, y - 1.5, 3, 3)
      continue
    }
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fillStyle = labelColour(n.label)
    ctx.fill()
    ctx.strokeStyle = onPath ? "#b3402a" : "#fafaf9"
    ctx.lineWidth = isSelected ? 2.6 : onPath ? 2.2 : 1.1
    ctx.stroke()
    if (isSelected) {
      ctx.beginPath()
      ctx.arc(x, y, r + 4.5, 0, Math.PI * 2)
      ctx.strokeStyle = "#1b1c1e"
      ctx.lineWidth = 1.2
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1

  // Labels: stock halo first, then ink; a label yields to a bigger
  // node's label rather than overprint it. Above the label budget the
  // disc reads as dots and labels nothing.
  if (state.nodes.length <= LABEL_CAP) {
    ctx.font = '11px "Cascadia Mono", Consolas, monospace'
    ctx.textAlign = "center"
    const placed: Array<[number, number, number, number]> = []
    const labelled = [...state.nodes].sort((a, b) => b.degree - a.degree)
    for (const n of labelled) {
      const k = keyOf(n.label, n.name)
      const onPath = pathState !== null && pathState.nodeKeys.has(k)
      const isSelected = selection.has(k)
      if (!onPath && !isSelected && cam.k < 0.5 && n.degree < 24) continue
      const x = toScreenX(n.x)
      const y = toScreenY(n.y)
      if (x < 0 || y < 0 || x > canvasWidth || y > canvasHeight) continue
      const label = truncated(n.name, 26)
      const half = ctx.measureText(label).width / 2 + 3
      const bx = Math.min(Math.max(x, half + 4), canvasWidth - half - 4)
      const box: [number, number, number, number] = [bx - half, y + 8, half * 2, 13]
      const clashes = placed.some(
        (other) =>
          box[0] < other[0] + other[2] && box[0] + box[2] > other[0] &&
          box[1] < other[1] + other[3] && box[1] + box[3] > other[1]
      )
      if (clashes) continue
      placed.push(box)
      ctx.globalAlpha = pathState !== null && !onPath && !isSelected ? 0.25 : 1
      const labelY = y + (isSelected ? 24 : 18) * Math.max(1, Math.min(1.6, cam.k))
      ctx.lineWidth = 3
      ctx.strokeStyle = "#fafaf9"
      ctx.strokeText(label, bx, labelY)
      ctx.fillStyle = "#1b1c1e"
      ctx.fillText(label, bx, labelY)
    }
    ctx.globalAlpha = 1
    ctx.textAlign = "left"
  }

  positionNodeButtons()
}

/* --- the keyboard surface over the graph ------------------------------------ */

const nodeButtons = new Map<string, HTMLButtonElement>()

function rebuildNodeButtons(): void {
  const host = $("graph-nodes")
  host.innerHTML = ""
  nodeButtons.clear()
  // A keyboard control per drawn node, up to a budget: the highest
  // degree first, the selection always. 239,000 transparent buttons
  // would be neither keyboard help nor DOM.
  const state = drawnState().nodes
  const capped = state.length > 400
    ? [
        ...state.filter((n) => selection.has(keyOf(n.label, n.name))),
        ...[...state]
          .filter((n) => !selection.has(keyOf(n.label, n.name)))
          .sort((a, b) => b.degree - a.degree)
          .slice(0, 400)
      ]
    : state
  for (const n of capped) {
    const k = keyOf(n.label, n.name)
    const button = document.createElement("button")
    button.type = "button"
    button.className = "graph-node"
    button.dataset["key"] = k
    button.setAttribute(
      "aria-label",
      `${n.label}: ${n.name}${selection.has(k) ? ", selected" : ""}`
    )
    button.addEventListener("focus", () => {
      const current = nodes.get(k)
      if (current !== undefined) showNodeCard(current)
    })
    button.addEventListener("click", () => {
      const current = nodes.get(k)
      if (current !== undefined) void selectNode(current)
    })
    host.append(button)
    nodeButtons.set(k, button)
  }
  positionNodeButtons()
}

function positionNodeButtons(): void {
  for (const [k, button] of nodeButtons) {
    const n = nodes.get(k)
    if (n === undefined) continue
    const x = toScreenX(n.x)
    const y = toScreenY(n.y)
    const off = x < -20 || y < -20 || x > canvasWidth + 20 || y > canvasHeight + 20
    if (off) {
      button.style.display = "none"
      continue
    }
    button.style.display = ""
    button.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`
  }
}

/* --- growing ------------------------------------------------------------------ */

function setHudLine(text: string): void {
  $("hud-line").textContent = text
}

function hudStatus(): void {
  const state = drawnState()
  let line = `${fmt(state.nodes.length)} nodes · ${fmt(state.edges.length)} relations on the desk`
  if (state.edges.length > EDGE_DRAW_CAP) {
    line = `${line} — the lines are skipped above ${fmt(EDGE_DRAW_CAP)}; zoom in or narrow the lens`
  } else if (state.nodes.length > SIM_CAP) {
    line = `${line} — the layout stands still above ${fmt(SIM_CAP)} nodes`
  }
  setHudLine(line)
}

/** One node onto the selection: its one hop comes onto the desk. The
 * camera stays where the visitor put it. */
function selectNode(node: GNode): void {
  const k = keyOf(node.label, node.name)
  if (!selection.has(k)) {
    selection.add(k)
    // A selected node stays where it stands; the desk draws its one
    // hop around it.
    node.fixed = true
    paged.set(k, new Map())
  }
  syncArranged()
  invalidateDrawn()
  showNodeCard(node)
  rebuildNodeButtons()
  updateSelectionRail()
  updateChipCounts()
  hudStatus()
  writeSelectionToUrl()
  reheat()
}

/** Take one node off the selection; the desk recomputes. With nothing
 * selected the desk is empty and the rail says so. */
function deselect(k: string): void {
  if (!selection.has(k)) return
  const n = nodes.get(k)
  if (n !== undefined) n.fixed = false
  selection.delete(k)
  paged.delete(k)
  syncArranged()
  invalidateDrawn()
  updateSelectionRail()
  rebuildNodeButtons()
  updateChipCounts()
  hudStatus()
  writeSelectionToUrl()
  needsRedraw = true
  startLoop()
}

/* --- the selection in the URL ------------------------------------------------- */

/**
 * The desk's selection rides the URL's hash — `#sel=Label:Name,Label:Name`,
 * each part URI-encoded — so a desk can be shared as a link (kolofon/004
 * phase 5 S3). Every selection change rewrites the hash without a
 * history entry; opening the link selects the nodes it carries and skips
 * the ones the store does not hold. A Record's own name carries a colon
 * (`dreamsea:DS-123`), so the entry splits on the first colon of the raw
 * part, before decoding.
 */
function selectionFromUrl(): Array<{ label: string; name: string }> {
  const out: Array<{ label: string; name: string }> = []
  const at = /^#sel=(.*)$/.exec(window.location.hash)
  if (at === null) return out
  const decode = (s: string): string => {
    try {
      return decodeURIComponent(s)
    } catch {
      return s
    }
  }
  for (const part of at[1]!.split(",")) {
    if (part === "") continue
    const sep = part.indexOf(":")
    if (sep <= 0) continue
    const label = decode(part.slice(0, sep))
    const name = decode(part.slice(sep + 1))
    if (label !== "" && name !== "") out.push({ label, name })
  }
  return out
}

function writeSelectionToUrl(): void {
  const parts = [...selection]
    .sort()
    .map((k) => {
      const n = nodes.get(k)
      return n === undefined ? "" : `${encodeURIComponent(n.label)}:${encodeURIComponent(n.name)}`
    })
    .filter((p) => p !== "")
  const hash = parts.length > 0 ? `#sel=${parts.join(",")}` : ""
  history.replaceState(null, "", window.location.pathname + window.location.search + hash)
}

/* --- the card ---------------------------------------------------------------- */

/**
 * The read behind a relation, spelled out. The mention chain —
 * MENTIONS, HAS_STRING, INTERPRETED_AS — carries the place: the
 * Mention's field, its start and its end. The store carries the
 * field's text only for the colophon (`text_as_written` on the
 * Colophon node), so only there can the page draw the mark: the
 * mention's string, marked inside the sentence. Every other field's
 * text stays in the datasets, and the panel says plainly that the
 * read located no span. The page never claims a mark it did not draw.
 */
function readSection(edge: GEdge, host: HTMLElement): void {
  let mentionKey: string | undefined
  if (edge.type === "MENTIONS") mentionKey = keyOf(edge.toLabel, edge.to)
  else if (edge.type === "HAS_STRING" || edge.type === "INTERPRETED_AS") {
    mentionKey = keyOf(edge.fromLabel, edge.from)
  }
  if (mentionKey === undefined) return
  const recordKey = mentionRecord.get(mentionKey)
  const mention = nodes.get(mentionKey)
  const field = String(mention?.props["field"] ?? edge.props["field"] ?? "")
  const start = mention?.props["start"]
  const end = mention?.props["end"]
  const value =
    edge.type === "HAS_STRING" ? edge.to : mentionString.get(mentionKey)
  const line = document.createElement("p")
  line.className = "read-line"
  const where: Array<string> = []
  if (recordKey !== undefined) where.push(truncated(recordKey.split("\u0000")[1] ?? "", 60))
  if (field !== "") where.push(`field ${field}`)
  if (typeof start === "number" && typeof end === "number") where.push(`place ${start}–${end}`)
  line.textContent = `the read: ${where.join(" · ")}`
  host.append(line)
  // The sentence: the store carries the field's text for the colophon
  // and for no other field.
  const sentence =
    field === "colophon" && recordKey !== undefined ? recordColophon.get(recordKey) : undefined
  const p = document.createElement("p")
  let marked = false
  if (sentence !== undefined && sentence.length > 0 && value !== undefined && value.length > 0) {
    const at = sentence.indexOf(value)
    if (at >= 0) {
      p.append(document.createTextNode(sentence.slice(0, at)))
      const span = document.createElement("span")
      span.className = "span"
      span.textContent = value
      p.append(span, document.createTextNode(sentence.slice(at + value.length)))
      marked = true
    } else {
      p.textContent = sentence
    }
    host.append(p)
  }
  const whereLine = document.createElement("p")
  whereLine.className = originOf(edge.props) === "inferred" ? "origin-read" : "origin-decided"
  whereLine.textContent = marked
    ? "read from the prose — the span is marked"
    : "the read located no span"
  host.append(whereLine)
}

function fieldsList(props: Props, skip: ReadonlyArray<string>): HTMLDListElement {
  const dl = document.createElement("dl")
  dl.className = "card-fields"
  const rows = Object.keys(props)
    .filter((key) => !skip.includes(key))
    .sort()
  for (const key of rows) {
    const dt = document.createElement("dt")
    dt.textContent = key
    const dd = document.createElement("dd")
    dd.textContent = String(props[key] ?? "")
    dl.append(dt, dd)
  }
  return dl
}

const RELATION_SKIP = ["origin"] as const

function relationRow(edge: GEdge, side: GNode | undefined): HTMLDetailsElement {
  const details = document.createElement("details")
  details.className = "rel"
  const summary = document.createElement("summary")
  const dir = document.createElement("span")
  dir.className = "rel-dir"
  if (side !== undefined) {
    dir.textContent = keyOf(edge.fromLabel, edge.from) === keyOf(side.label, side.name) ? "→" : "←"
  } else {
    dir.textContent = "—"
  }
  const origin = document.createElement("span")
  origin.className = "rel-origin"
  origin.dataset["origin"] = originOf(edge.props)
  origin.textContent = originOf(edge.props)
  const other =
    side !== undefined &&
      keyOf(edge.fromLabel, edge.from) === keyOf(side.label, side.name)
      ? `${edge.toLabel}: ${edge.to}`
      : `${edge.fromLabel}: ${edge.from}`
  const name = document.createElement("span")
  name.className = "rel-other-name"
  name.textContent = truncated(other, 60)
  summary.append(dir, name, origin)
  details.append(summary)
  const body = document.createElement("div")
  body.className = "rel-body"
  body.append(fieldsList(edge.props, RELATION_SKIP))
  const words = document.createElement("p")
  words.className = "q-body"
  words.textContent = provenanceWords(edge)
  body.append(words)
  readSection(edge, body)
  if (side !== undefined) {
    const walkTo =
      keyOf(edge.fromLabel, edge.from) === keyOf(side.label, side.name)
        ? { label: edge.toLabel, name: edge.to }
        : { label: edge.fromLabel, name: edge.from }
    const walk = document.createElement("button")
    walk.type = "button"
    walk.className = "rel-other"
    walk.textContent = `Walk to ${truncated(walkTo.name, 46)}`
    walk.addEventListener("click", () => {
      const target = nodeAt(walkTo.label, walkTo.name)
      if (target !== undefined) selectNode(target)
    })
    body.append(walk)
  }
  details.append(body)
  return details
}

function showNodeCard(node: GNode): void {
  const card = $("card")
  card.hidden = false
  $("card-name").textContent = node.name
  const k = keyOf(node.label, node.name)
  $("card-kind").textContent = `${node.label} · ${fmt(node.degree)} relations`
  const body = $("card-body")
  body.innerHTML = ""

  const nodeProps = Object.keys(node.props).filter((key) => key !== "name")
  if (nodeProps.length > 0) {
    const picked: { [key: string]: string | number | boolean | null } = {}
    for (const key of nodeProps) picked[key] = node.props[key] ?? null
    body.append(fieldsList(picked, []))
  }

  const incidentEdges = incident.get(k) ?? []
  if (!selection.has(k)) {
    const hint = document.createElement("p")
    hint.className = "note"
    hint.textContent = "This node is on the desk as a neighbour. Click it to select it and draw its one hop."
    body.append(hint)
  }
  if (incidentEdges.length === 0) {
    const note = document.createElement("p")
    note.className = "note"
    note.textContent = "The store holds no relation for this node."
    body.append(note)
    return
  }

  const byType = new Map<string, Array<GEdge>>()
  for (const e of incidentEdges) {
    const list = byType.get(e.type) ?? []
    list.push(e)
    byType.set(e.type, list)
  }
  const pages = paged.get(k)
  for (const type of [...byType.keys()].sort()) {
    const list = byType.get(type) ?? []
    const group = document.createElement("div")
    group.className = "rel-group"
    const head = document.createElement("div")
    head.className = "rel-group-head"
    const typeEl = document.createElement("span")
    typeEl.className = "rel-group-type"
    typeEl.textContent = type
    const countEl = document.createElement("span")
    countEl.className = "rel-group-count"
    const shown = Math.min(pages?.get(type) ?? TYPE_CAP, list.length)
    countEl.textContent =
      list.length > shown
        ? `${fmt(shown)} of ${fmt(list.length)}`
        : fmt(list.length)
    head.append(typeEl, countEl)
    group.append(head)
    const sorted = [...list].sort((a, b) => String(a.props["field"] ?? "").localeCompare(String(b.props["field"] ?? "")))
    for (const e of sorted.slice(0, shown)) {
      group.append(relationRow(e, node))
    }
    if (list.length > shown) {
      const more = document.createElement("button")
      more.type = "button"
      more.className = "rel-more"
      const next = Math.min(TYPE_CAP, list.length - shown)
      more.textContent = `Show ${fmt(next)} more of ${fmt(list.length)}`
      more.addEventListener("click", () => {
        const page = pages?.get(type) ?? TYPE_CAP
        pages?.set(type, page + TYPE_CAP)
        // The desk draws the card's slice: paging redraws.
        syncArranged()
        invalidateDrawn()
        rebuildNodeButtons()
        updateChipCounts()
        hudStatus()
        showNodeCard(node)
        reheat()
      })
      group.append(more)
    }
    body.append(group)
  }
}

function showEdgeCard(list: ReadonlyArray<GEdge>): void {
  const first = list[0]
  if (first === undefined) return
  const card = $("card")
  card.hidden = false
  $("card-name").textContent = first.type
  $("card-kind").textContent = `${first.fromLabel}: ${first.from} — ${first.toLabel}: ${first.to}`
  const body = $("card-body")
  body.innerHTML = ""
  const ends = [
    { label: first.fromLabel, name: first.from },
    { label: first.toLabel, name: first.to }
  ]
  for (const end of ends) {
    const walk = document.createElement("button")
    walk.type = "button"
    walk.className = "rel-other"
    walk.textContent = `Walk to ${truncated(end.name, 46)}`
    walk.addEventListener("click", () => {
      const target = nodeAt(end.label, end.name)
      if (target !== undefined) selectNode(target)
    })
    body.append(walk)
  }
  for (const e of list) {
    body.append(relationRow(e, undefined))
  }
}

/* --- the search ---------------------------------------------------------------- */

interface SearchPick {
  label: string
  name: string
  deg: number
}

function makeSearch(input: HTMLInputElement, results: HTMLElement, onPick: (pick: SearchPick) => void): void {
  let timer: number | null = null
  let items: Array<SearchPick> = []
  let active = -1

  const hide = (): void => {
    results.hidden = true
    input.setAttribute("aria-expanded", "false")
    active = -1
  }

  const render = (note?: string): void => {
    results.innerHTML = ""
    if (note !== undefined) {
      const p = document.createElement("p")
      p.className = "search-empty"
      p.textContent = note
      results.append(p)
      results.hidden = false
      input.setAttribute("aria-expanded", "true")
      return
    }
    items.forEach((item, i) => {
      const button = document.createElement("button")
      button.type = "button"
      button.className = "search-result"
      button.id = `${results.id}-opt-${i}`
      button.setAttribute("role", "option")
      button.setAttribute("aria-selected", String(i === active))
      const kind = document.createElement("span")
      kind.className = "result-kind"
      kind.textContent = item.label
      const name = document.createElement("span")
      name.className = "result-name"
      name.textContent = item.name
      const deg = document.createElement("span")
      deg.className = "result-deg"
      deg.textContent = `${fmt(item.deg)} rel`
      button.append(kind, name, deg)
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault()
        pick(i)
      })
      results.append(button)
    })
    results.hidden = false
    input.setAttribute("aria-expanded", "true")
  }

  const pick = (i: number): void => {
    const item = items[i]
    if (item === undefined) return
    input.value = item.name
    hide()
    onPick(item)
  }

  const run = (): void => {
    const q = input.value.trim()
    if (q.length < 2) {
      hide()
      return
    }
    const answer = ask(SEARCH_STATEMENT, { q })
    if (answer.error !== null) {
      items = []
      render(`The engine refused the search: ${truncated(answer.error, 120)}`)
      return
    }
    items = answer.rows.map((row) => ({
      label: String(row["l"] ?? ""),
      name: String(row["name"] ?? ""),
      deg: Number(row["deg"] ?? 0)
    }))
    active = -1
    render(items.length === 0 ? `Nothing in the vault matches “${truncated(q, 40)}”.` : undefined)
  }

  input.addEventListener("input", () => {
    if (timer !== null) window.clearTimeout(timer)
    timer = window.setTimeout(run, SEARCH_DEBOUNCE)
  })
  input.addEventListener("keydown", (event) => {
    if (results.hidden) return
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault()
      if (items.length === 0) return
      active = event.key === "ArrowDown"
        ? Math.min(items.length - 1, active + 1)
        : Math.max(0, active - 1)
      render()
      input.setAttribute("aria-activedescendant", `${results.id}-opt-${active}`)
    } else if (event.key === "Enter") {
      event.preventDefault()
      if (active >= 0) pick(active)
    } else if (event.key === "Escape") {
      hide()
    }
  })
  document.addEventListener("pointerdown", (event) => {
    if (!results.hidden && event.target instanceof Node && !results.contains(event.target) && event.target !== input) {
      hide()
    }
  })
}

/* --- the path -------------------------------------------------------------------- */

let pathA: SearchPick | null = null
let pathB: SearchPick | null = null

function updatePathRun(): void {
  const run = $<HTMLButtonElement>("path-run")
  run.disabled = pathA === null || pathB === null
}

function clearPath(): void {
  pathState = null
  invalidateDrawn()
  $("path-result").hidden = true
  needsRedraw = true
  startLoop()
}

function evidenceBlock(props: Props): HTMLElement {
  const wrap = document.createElement("div")
  const p = document.createElement("p")
  p.className = "q-body"
  // The hop's trace: what the relation carries, in its own words.
  const bits: Array<string> = []
  const field = props["field"]
  if (typeof field === "string" && field.length > 0) bits.push(`field ${field}`)
  if (props["slot"] !== null && props["slot"] !== undefined) bits.push(`slot ${String(props["slot"])}`)
  const row = props["row"]
  if (typeof row === "string" && row.length > 0) bits.push(`row ${truncated(row, 46)}`)
  const heuristic = props["heuristic"]
  if (typeof heuristic === "string" && heuristic.length > 0) bits.push(`heuristic ${heuristic}`)
  const source = props["source"]
  if (typeof source === "string" && source.length > 0) bits.push(`source ${truncated(source, 60)}`)
  if (props["confidence"] !== null && props["confidence"] !== undefined) {
    bits.push(`confidence ${String(props["confidence"])}`)
  }
  const level = props["level"]
  if (typeof level === "string" && level.length > 0) bits.push(`level ${level}`)
  p.textContent = bits.length > 0 ? bits.join(" · ") : "no properties on this hop"
  wrap.append(p)
  return wrap
}

async function runPath(): Promise<void> {
  if (pathA === null || pathB === null) return
  if (pathA.label === pathB.label && pathA.name === pathB.name) {
    const box = $("path-result")
    box.innerHTML = ""
    const miss = document.createElement("p")
    miss.className = "path-miss"
    miss.textContent = "Pick two different nodes."
    box.append(miss)
    box.hidden = false
    return
  }
  const aLabel = isDeclaredLabel(pathA.label) ? pathA.label : null
  const bLabel = isDeclaredLabel(pathB.label) ? pathB.label : null
  const box = $("path-result")
  box.innerHTML = ""
  if (aLabel === null || bLabel === null) {
    const miss = document.createElement("p")
    miss.className = "path-miss"
    miss.textContent = "The model does not declare one of these labels; the path is refused."
    box.append(miss)
    box.hidden = false
    return
  }
  const answer = ask(pathStatement(aLabel, bLabel), { a: pathA.name, b: pathB.name })
  if (answer.error !== null) {
    const miss = document.createElement("p")
    miss.className = "path-miss"
    miss.textContent = `The engine refused the path: ${truncated(answer.error, 140)}`
    box.append(miss)
    box.hidden = false
    return
  }
  const row = answer.rows[0]
  if (row === undefined) {
    const miss = document.createElement("p")
    miss.className = "path-miss"
    miss.textContent =
      `No path within ${PATH_BOUND} hops between “${truncated(pathA.name, 40)}” and “${truncated(pathB.name, 40)}”.`
    box.append(miss)
    box.hidden = false
    return
  }
  const labels = (Array.isArray(row["labels"]) ? row["labels"] : []) as Array<string>
  const names = (Array.isArray(row["names"]) ? row["names"] : []) as Array<string>
  const types = (Array.isArray(row["types"]) ? row["types"] : []) as Array<string>
  const slabs = (Array.isArray(row["slabs"]) ? row["slabs"] : []) as Array<string>
  const snames = (Array.isArray(row["snames"]) ? row["snames"] : []) as Array<string>
  const enames = (Array.isArray(row["enames"]) ? row["enames"] : []) as Array<string>
  const evidence = (Array.isArray(row["evidence"]) ? row["evidence"] : []) as Array<Props>
  const hops = Number(row["hops"] ?? 0)

  // The chain joins the desk: the path's nodes and relations — they
  // are already in the pool — stay visible while the path is active.
  const chainNodes: Array<GNode> = []
  const pairTypes = new Set<string>()
  const nodeKeys = new Set<string>()
  for (let i = 0; i < names.length; i++) {
    const label = labels[i] ?? ""
    const name = names[i] ?? ""
    if (label === "" || name === "") continue
    const n = nodeAt(label, name)
    if (n === undefined) continue
    chainNodes.push(n)
    nodeKeys.add(keyOf(n.label, n.name))
  }
  for (let i = 0; i < types.length; i++) {
    const hop: GEdge = {
      type: types[i] ?? "",
      fromLabel: slabs[i] ?? "",
      from: snames[i] ?? "",
      toLabel: labels[i + 1] ?? "",
      to: names[i + 1] ?? "",
      props: evidence[i] ?? {}
    }
    if (hop.type === "") continue
    pairTypes.add(pairKey(hop))
  }
  pathState = { nodeKeys, pairTypes }
  invalidateDrawn()

  // The answer, spelled out: the chain, the bound it used, then each
  // hop with its evidence.
  const chain = document.createElement("p")
  chain.className = "path-chain"
  names.forEach((name, i) => {
    if (i > 0) {
      const arrow = document.createElement("b")
      arrow.textContent = " → "
      chain.append(arrow)
    }
    chain.append(document.createTextNode(truncated(name, 46)))
  })
  const count = document.createElement("b")
  count.textContent = `  (${hops} ${hops === 1 ? "hop" : "hops"}, bound ${PATH_BOUND})`
  chain.append(count)
  box.append(chain)
  const list = document.createElement("ul")
  list.className = "path-hops"
  for (let i = 0; i < types.length; i++) {
    const li = document.createElement("li")
    const head = document.createElement("p")
    head.className = "q-body"
    head.textContent = `${types[i] ?? ""} · ${snames[i] ?? ""} → ${enames[i] ?? ""}`
    li.append(head)
    li.append(evidenceBlock(evidence[i] ?? {}))
    list.append(li)
  }
  box.append(list)
  const clear = document.createElement("button")
  clear.type = "button"
  clear.className = "path-clear"
  clear.textContent = "Clear"
  clear.addEventListener("click", clearPath)
  box.append(clear)
  box.hidden = false

  rebuildNodeButtons()
  updateChipCounts()
  hudStatus()
  fitView(chainNodes)
  reheat()
}

/* --- the lens: chips ------------------------------------------------------------ */

function chipButton(kind: keyof typeof filterState, value: string, label: string, swatch?: string, lineStyle?: string): HTMLButtonElement {
  const chip = document.createElement("button")
  chip.type = "button"
  chip.className = "chip"
  chip.dataset["kind"] = kind
  chip.dataset["value"] = value
  chip.setAttribute("aria-pressed", "true")
  if (swatch !== undefined) {
    const dot = document.createElement("i")
    dot.className = "chip-swatch"
    dot.style.setProperty("--chip", swatch)
    chip.append(dot)
  }
  if (lineStyle !== undefined) {
    const line = document.createElement("i")
    line.className = "chip-line"
    line.dataset["line"] = lineStyle
    chip.append(line)
  }
  chip.append(document.createTextNode(label))
  const count = document.createElement("span")
  count.className = "chip-count"
  count.dataset["role"] = "count"
  chip.append(count)
  chip.addEventListener("click", () => {
    const set = filterState[kind]
    if (set.has(value)) {
      set.delete(value)
      chip.setAttribute("aria-pressed", "false")
    } else {
      set.add(value)
      chip.setAttribute("aria-pressed", "true")
    }
    syncArranged()
    invalidateDrawn()
    updateChipCounts()
    rebuildNodeButtons()
    hudStatus()
    needsRedraw = true
    reheat(0.4)
  })
  return chip
}

function buildChips(payload: Payload): void {
  const host = $("filters")
  host.innerHTML = ""

  const group = (caption: string): { wrap: HTMLElement; host: HTMLElement } => {
    const wrap = document.createElement("span")
    wrap.className = "filter-group"
    const cap = document.createElement("span")
    cap.className = "filter-caption"
    cap.textContent = caption
    wrap.append(cap)
    host.append(wrap)
    return { wrap, host: wrap }
  }

  const labelsGroup = group("Labels")
  for (const l of payload.meta.model.labels) {
    labelsGroup.host.append(chipButton("labels", l.label, l.label, labelColour(l.label)))
  }
  filterState.labels.clear()
  for (const l of payload.meta.model.labels) filterState.labels.add(l.label)

  const typesGroup = group("Relations")
  for (const r of payload.meta.model.relations) {
    typesGroup.host.append(chipButton("types", r.type, r.type))
  }
  filterState.types.clear()
  for (const r of payload.meta.model.relations) filterState.types.add(r.type)

  const originsGroup = group("Provenance")
  for (const o of PROVENANCE) {
    originsGroup.host.append(chipButton("origins", o, o, undefined, o))
  }
  filterState.origins.clear()
  for (const o of PROVENANCE) filterState.origins.add(o)

  updateChipCounts()
}

function updateChipCounts(): void {
  const state = drawnState()
  const labelCounts = new Map<string, number>()
  for (const n of state.nodes) {
    labelCounts.set(n.label, (labelCounts.get(n.label) ?? 0) + 1)
  }
  const typeCounts = new Map<string, number>()
  const originCounts = new Map<string, number>()
  const seen = new Set<string>()
  for (const e of state.edges) {
    typeCounts.set(e.type, (typeCounts.get(e.type) ?? 0) + 1)
    const o = originOf(e.props)
    originCounts.set(o, (originCounts.get(o) ?? 0) + 1)
    seen.add(dirKey(e))
  }
  for (const chip of Array.of(...$("filters").querySelectorAll<HTMLButtonElement>(".chip"))) {
    const kind = chip.dataset["kind"] as keyof typeof filterState | undefined
    const value = chip.dataset["value"] ?? ""
    if (kind === undefined) continue
    const countEl = chip.querySelector<HTMLElement>('[data-role="count"]')
    if (countEl === null) continue
    let drawn = 0
    let total = 0
    if (kind === "labels") {
      drawn = labelCounts.get(value) ?? 0
      total = storeCounts.labels.get(value) ?? 0
    } else if (kind === "types") {
      drawn = typeCounts.get(value) ?? 0
      total = storeCounts.types.get(value) ?? 0
    } else {
      drawn = originCounts.get(value) ?? 0
      total = storeCounts.origins.get(value) ?? 0
    }
    countEl.textContent = ` ${fmt(drawn)}`
    chip.title = `${fmt(drawn)} on the desk of ${fmt(total)} in the store`
  }
}

/* --- the selection rail --- */

/** The rail's list: every selected node, click to take it off. */
function updateSelectionRail(): void {
  const list = $("selection-list")
  list.innerHTML = ""
  const keys = [...selection].sort()
  $("selection-empty").hidden = keys.length > 0
  for (const k of keys) {
    const n = nodes.get(k)
    if (n === undefined) continue
    const item = document.createElement("li")
    const button = document.createElement("button")
    button.type = "button"
    button.className = "sel-item"
    button.setAttribute("aria-label", `Remove ${n.label} ${n.name} from the selection`)
    const swatch = document.createElement("i")
    swatch.className = "sel-swatch"
    swatch.style.setProperty("--chip", labelColour(n.label))
    const name = document.createElement("span")
    name.className = "sel-name"
    name.textContent = n.name
    const kind = document.createElement("span")
    kind.className = "sel-kind"
    kind.textContent = n.label
    button.append(swatch, name, kind)
    button.addEventListener("click", () => deselect(k))
    item.append(button)
    list.append(item)
  }
}

/* --- the pointer: pan, zoom, pick ---------------------------------------------- */

function wireCanvas(): void {
  const canvas = $<HTMLCanvasElement>("graph-canvas")
  let dragging = false
  let moved = 0
  let lastX = 0
  let lastY = 0

  canvas.addEventListener("pointerdown", (event) => {
    dragging = true
    moved = 0
    lastX = event.clientX
    lastY = event.clientY
    canvas.setPointerCapture(event.pointerId)
    canvas.classList.add("grabbing")
  })
  canvas.addEventListener("pointermove", (event) => {
    if (!dragging) return
    const dx = event.clientX - lastX
    const dy = event.clientY - lastY
    lastX = event.clientX
    lastY = event.clientY
    moved += Math.abs(dx) + Math.abs(dy)
    cam.x -= dx / cam.k
    cam.y -= dy / cam.k
    needsRedraw = true
    startLoop()
  })
  canvas.addEventListener("pointerup", (event) => {
    dragging = false
    canvas.classList.remove("grabbing")
    if (moved <= 4) pickAt(event.clientX, event.clientY)
  })
  canvas.addEventListener("pointercancel", () => {
    dragging = false
    canvas.classList.remove("grabbing")
  })
  canvas.addEventListener("wheel", (event) => {
    event.preventDefault()
    const box = canvas.getBoundingClientRect()
    const mx = event.clientX - box.left
    const my = event.clientY - box.top
    const factor = Math.exp(-event.deltaY * 0.0016)
    const nextK = Math.min(5, Math.max(0.04, cam.k * factor))
    cam.x += (mx - canvasWidth / 2) * (1 / cam.k - 1 / nextK)
    cam.y += (my - canvasHeight / 2) * (1 / cam.k - 1 / nextK)
    cam.k = nextK
    needsRedraw = true
    startLoop()
  }, { passive: false })

  function pickAt(clientX: number, clientY: number): void {
    const box = canvas.getBoundingClientRect()
    const x = clientX - box.left
    const y = clientY - box.top
    const state = drawnState()
    // The nearest node within reach wins.
    let bestNode: GNode | undefined
    let bestDistance = Infinity
    for (const n of state.nodes) {
      const d = Math.hypot(toScreenX(n.x) - x, toScreenY(n.y) - y)
      const reach = Math.max(12, radiusOf(n) * cam.k + 6)
      if (d < reach && d < bestDistance) {
        bestNode = n
        bestDistance = d
      }
    }
    if (bestNode !== undefined) {
      void selectNode(bestNode)
      return
    }
    // Then the nearest line, and every relation riding it.
    const pairTypes = new Set<string>()
    for (const e of state.edges) pairTypes.add(pairKey(e))
    let bestPair: string | null = null
    let bestEdgeDistance = 7
    for (const pk of pairTypes) {
      const list = edgeIndex.get(pk)
      const first = list?.[0]
      if (first === undefined) continue
      const a = nodeAt(first.fromLabel, first.from)
      const b = nodeAt(first.toLabel, first.to)
      if (a === undefined || b === undefined) continue
      const ax = toScreenX(a.x)
      const ay = toScreenY(a.y)
      const bx = toScreenX(b.x)
      const by = toScreenY(b.y)
      const len2 = (bx - ax) * (bx - ax) + (by - ay) * (by - ay)
      if (len2 === 0) continue
      let t = ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / len2
      t = Math.max(0, Math.min(1, t))
      const px = ax + (bx - ax) * t
      const py = ay + (by - ay) * t
      const d = Math.hypot(px - x, py - y)
      if (d < bestEdgeDistance) {
        bestEdgeDistance = d
        bestPair = pk
      }
    }
    if (bestPair !== null) {
      const list = edgeIndex.get(bestPair)
      if (list !== undefined && list.length > 0) showEdgeCard(list)
      return
    }
    $("card").hidden = true
  }
}

/* --- the query book ------------------------------------------------------------- */

/**
 * One named query, as the query worker baked it into queries/results/
 * (the record QUERY-BOOK.md names: id, act, question, statement,
 * params, shape, rule, expectation, and the answer). The build emits
 * the forty records as kolofon-queries.json beside the page; the
 * picker reads them without a round trip to the engine — the results
 * are baked, not run on the desk.
 */
interface NamedQueryResult {
  readonly id: string
  readonly act: number
  readonly question: string
  readonly shape: string
  readonly statement: string
  readonly params: Readonly<Record<string, unknown>> | null
  readonly rule?: string
  readonly expectation?: string
  readonly reason?: string
  readonly source?: string
  readonly status: string
  readonly rowCount: number
  readonly columns: ReadonlyArray<string>
  readonly rows: ReadonlyArray<Record<string, unknown>>
  readonly lint: { readonly ok: boolean; readonly findings: ReadonlyArray<string> }
}

const QUERY_BOOK_ASSET = "./kolofon-queries.json"

/** The query book's baked results, from the asset beside the page. */
async function fetchQueries(): Promise<ReadonlyArray<NamedQueryResult>> {
  const response = await fetch(QUERY_BOOK_ASSET)
  if (!response.ok) {
    throw new Error(
      `the query book's asset is missing (HTTP ${response.status}) — ` +
        "run the whole book (mise run query -- --all), then rebuild the explorer"
    )
  }
  const parsed: unknown = await response.json()
  if (!Array.isArray(parsed)) {
    throw new Error("the query book's asset is not the forty named queries' results")
  }
  return parsed as ReadonlyArray<NamedQueryResult>
}

/** A cell value as text: primitives as they are, lists joined, the rest JSON. */
const queryCellText = (v: unknown): string => {
  if (v === null || v === undefined) return "—"
  if (typeof v === "string") return v
  if (typeof v === "number" || typeof v === "boolean" || typeof v === "bigint") return String(v)
  if (Array.isArray(v)) {
    return v.every((x) => x === null || ["string", "number", "boolean", "bigint"].includes(typeof x))
      ? v.map((x) => queryCellText(x)).join(" · ")
      : JSON.stringify(v)
  }
  return JSON.stringify(v)
}

function queryItem(q: NamedQueryResult): HTMLButtonElement {
  const item = document.createElement("button")
  item.type = "button"
  item.className = "q-item"
  item.dataset["id"] = q.id
  item.setAttribute("aria-pressed", "false")
  item.setAttribute("aria-label", `${q.id}, act ${q.act} — ${q.question}`)
  /* The filter reads this: the id, the question, and the values the
     query ran with — "crawfurd" finds the queries that name him. */
  item.dataset["search"] =
    [q.id, q.question, q.params === null || q.params === undefined ? "" : Object.values(q.params).map((v) => String(v)).join(" ")]
      .join(" ")
      .toLowerCase()
  const id = document.createElement("span")
  id.className = "q-item-id"
  id.textContent = q.id
  const question = document.createElement("span")
  question.className = "q-item-question"
  question.textContent = q.question
  const count = document.createElement("span")
  count.className = "q-item-count"
  if (q.rowCount === 0) count.classList.add("q-item-count-zero")
  count.textContent = fmt(q.rowCount)
  item.append(id, question, count)
  item.addEventListener("click", () => {
    for (const other of Array.of(...$("qbook-picker").querySelectorAll<HTMLButtonElement>(".q-item"))) {
      other.setAttribute("aria-pressed", other === item ? "true" : "false")
    }
    showQuery(q)
  })
  return item
}

/** The picker: the forty, grouped by act, filtered by the box above them. */
function filterQueryBook(raw: string): void {
  const needle = raw.trim().toLowerCase()
  let caption: HTMLElement | null = null
  let captionShown = false
  const settle = (): void => {
    if (caption !== null) caption.hidden = !captionShown
  }
  for (const el of Array.of(...$("qbook-picker").children)) {
    if (el.classList.contains("q-act-caption")) {
      settle()
      caption = el as HTMLElement
      captionShown = false
      continue
    }
    const item = el as HTMLElement
    const hit =
      needle === "" || (item.dataset["search"] ?? "").includes(needle)
    item.hidden = !hit
    if (hit) captionShown = true
  }
  settle()
}

function showQuery(q: NamedQueryResult): void {
  const pane = $("qbook-result")
  pane.innerHTML = ""
  pane.hidden = false

  const head = document.createElement("div")
  head.className = "q-head"
  const id = document.createElement("span")
  id.className = "q-id"
  id.dataset["id"] = q.id
  id.textContent = q.id
  const shape = document.createElement("span")
  shape.className = "q-shape"
  shape.dataset["shape"] = q.shape
  shape.textContent = q.shape
  const act = document.createElement("span")
  act.className = "q-act"
  act.textContent = `act ${q.act}`
  const status = document.createElement("span")
  status.className = "q-status"
  status.dataset["status"] = q.status
  status.textContent = q.status
  head.append(id, shape, act, status)

  const question = document.createElement("h3")
  question.className = "q-question"
  question.textContent = q.question
  pane.append(head, question)

  const params = q.params
  if (params !== null && params !== undefined && Object.keys(params).length > 0) {
    const dl = document.createElement("dl")
    dl.className = "card-fields q-params"
    for (const key of Object.keys(params)) {
      const dt = document.createElement("dt")
      dt.textContent = key
      const dd = document.createElement("dd")
      dd.textContent = queryCellText(params[key])
      dl.append(dt, dd)
    }
    pane.append(dl)
  }

  if (q.rule !== undefined && q.rule !== "") {
    const rule = document.createElement("p")
    rule.className = "q-rule"
    const word = document.createElement("strong")
    word.textContent = "The rule. "
    rule.append(word, document.createTextNode(q.rule))
    pane.append(rule)
  }
  if (q.expectation !== undefined && q.expectation !== "") {
    const expect = document.createElement("p")
    expect.className = "q-expect"
    expect.textContent = `The outline check expects: ${q.expectation}`
    pane.append(expect)
  }

  /* The result, in the record's shape. */
  if (q.rows.length === 0) {
    const empty = document.createElement("p")
    empty.className = "q-empty"
    empty.textContent = `0 rows — ${q.reason ?? "the statement returned nothing"}`
    pane.append(empty)
  } else if (q.shape === "value" && q.rows.length === 1) {
    const values = document.createElement("div")
    values.className = "q-values"
    const row = q.rows[0] ?? {}
    for (const col of q.columns) {
      const block = document.createElement("div")
      block.className = "q-value"
      const num = document.createElement("span")
      num.className = "q-value-num"
      num.textContent = queryCellText(row[col])
      const name = document.createElement("span")
      name.className = "q-value-name"
      name.textContent = col
      block.append(num, name)
      values.append(block)
    }
    pane.append(values)
  } else {
    const table = document.createElement("table")
    table.className = "q-table"
    const thead = document.createElement("thead")
    const headRow = document.createElement("tr")
    for (const col of q.columns) {
      const th = document.createElement("th")
      th.scope = "col"
      th.textContent = col
      headRow.append(th)
    }
    thead.append(headRow)
    const tbody = document.createElement("tbody")
    for (const row of q.rows) {
      const tr = document.createElement("tr")
      for (const col of q.columns) {
        const td = document.createElement("td")
        td.textContent = queryCellText(row[col])
        tr.append(td)
      }
      tbody.append(tr)
    }
    table.append(thead, tbody)
    pane.append(table)
  }

  /* The statement that produced it: the method, shown. A record whose
     rows came from a file and not from a statement says so. */
  if (q.statement === "") {
    const nostat = document.createElement("p")
    nostat.className = "q-nostatement"
    nostat.textContent =
      q.source === "resolution-report"
        ? "Not a statement: these rows come from data/resolution/report.json, the resolution layer's report."
        : "Not a statement: these rows come from outside the store."
    pane.append(nostat)
  } else {
    const stat = document.createElement("details")
    stat.className = "q-statement"
    stat.open = true
    const summary = document.createElement("summary")
    summary.textContent = "The statement that produced it"
    const pre = document.createElement("pre")
    pre.textContent = q.statement
    stat.append(summary, pre)
    pane.append(stat)
  }

  const meta = document.createElement("p")
  meta.className = "q-meta"
  const lintWords = q.lint.ok
    ? "the lint held"
    : `the lint refused: ${q.lint.findings.join("; ")}`
  meta.textContent = `${q.status} · ${fmt(q.rowCount)} ${q.rowCount === 1 ? "row" : "rows"} · ${lintWords}`
  pane.append(meta)
}

function buildQueryBook(queries: ReadonlyArray<NamedQueryResult>): void {
  const withRows = queries.filter((q) => q.rowCount > 0).length
  $("qbook-line").textContent =
    `${queries.length} named queries, baked from the store — ` +
    `${withRows} with rows, ${queries.length - withRows} empty`

  const picker = $("qbook-picker")
  picker.innerHTML = ""
  const byAct = new Map<number, Array<NamedQueryResult>>()
  for (const q of queries) {
    const list = byAct.get(q.act) ?? []
    list.push(q)
    byAct.set(q.act, list)
  }
  for (const act of [...byAct.keys()].sort((a, b) => a - b)) {
    const caption = document.createElement("p")
    caption.className = "q-act-caption"
    caption.textContent = `Act ${act}`
    picker.append(caption)
    const list = byAct.get(act) ?? []
    list.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    for (const q of list) picker.append(queryItem(q))
  }

  const filter = $<HTMLInputElement>("qbook-filter")
  filter.addEventListener("input", () => {
    filterQueryBook(filter.value)
  })

  const open = $("qbook-open")
  open.addEventListener("click", () => {
    const drawer = $("qbook")
    const next = drawer.hidden
    drawer.hidden = !next
    open.setAttribute("aria-expanded", next ? "true" : "false")
    if (next) filter.focus()
  })
  $("qbook-close").addEventListener("click", () => {
    $("qbook").hidden = true
    open.setAttribute("aria-expanded", "false")
  })

  $("qbox-run").addEventListener("click", () => {
    void runStatement()
  })
}

/* --- the statement box ------------------------------------------------------------ */

/**
 * The words a statement must not carry: the box reads only. The engine
 * would refuse the write too — every box statement runs under the read
 * access mode — but the page refuses first and says which word. CALL
 * is refused with them: a procedure call is nothing the page can vouch
 * for as a read.
 */
const WRITE_WORDS = /\b(CREATE|MERGE|DELETE|DETACH|SET|REMOVE|DROP|FOREACH|LOAD|CALL)\b/i

/** The strings stripped, so a literal never counts. */
const withoutStrings = (statement: string): string =>
  statement.replace(/'(?:[^'\\]|\\.)*'/g, " ").replace(/"(?:[^"\\]|\\.)*"/g, " ")

/**
 * The statement box's lint, the query book's own discipline: every
 * label and relation type the statement names must be one the declared
 * model holds. Property keys and functions stay the engine's half — it
 * refuses what the model does not hold, and the box prints the refusal.
 */
function statementLintFindings(statement: string): Array<string> {
  const bare = withoutStrings(statement)
  const failures: Array<string> = []
  for (const m of bare.matchAll(/(?:\||:)([A-Za-z][A-Za-z0-9_]*)/g)) {
    const tok = m[1]!
    if (/^[A-Z][A-Z0-9_]*$/.test(tok)) {
      if (!declaredTypes.has(tok)) failures.push(`the model does not declare the relationship type :${tok}`)
    } else if (!declaredLabels.has(tok)) {
      failures.push(`the model does not declare the label :${tok}`)
    }
  }
  return failures
}

function qboxRefusal(text: string): HTMLParagraphElement {
  const p = document.createElement("p")
  p.className = "qbox-refusal"
  p.textContent = text
  return p
}

/** A success envelope: `error` null, the result facts ride along. */
const isOkEnvelope = (env: Envelope): env is SuccessEnvelope =>
  env.error === null || env.error === undefined

/** Run the box's statement: the page's guards, then the engine, read-only. */
async function runStatement(): Promise<void> {
  const out = $("qbox-out")
  const status = $("qbox-status")
  const statement = $<HTMLTextAreaElement>("qbox-input").value.trim()
  delete status.dataset["done"]
  out.innerHTML = ""
  out.hidden = false

  const refuse = (text: string): void => {
    status.textContent = "refused by the page"
    status.dataset["done"] = "1"
    out.append(qboxRefusal(text))
  }

  if (statement === "") {
    refuse("Write a statement first — the box runs nothing empty.")
    return
  }
  const bare = withoutStrings(statement)

  const write = WRITE_WORDS.exec(bare)
  if (write !== null) {
    refuse(
      `The box reads only — it refuses "${write[1]}" before the engine sees it. ` +
        "Every statement here runs under the engine's read access mode, so the write would be refused there too.",
    )
    return
  }
  if (!/\bRETURN\b/i.test(bare)) {
    refuse("The box shows what a statement returns — there is no RETURN in this one.")
    return
  }
  if (!/\bLIMIT\b/i.test(bare)) {
    refuse(
      "The box asks for a LIMIT — the page cannot hold a statement that returns everything, " +
        "and no result is silently short. The query book's own statements carry theirs.",
    )
    return
  }
  const param = /\$[A-Za-z_][A-Za-z0-9_]*/.exec(bare)
  if (param !== null) {
    refuse(`The box takes no parameters — ${param[0]} has no value here. Write the value into the statement.`)
    return
  }
  const findings = statementLintFindings(statement)
  if (findings.length > 0) {
    refuse(
      "The declared model does not hold this statement: " + findings.join("; ") + ".",
    )
    return
  }
  if (engine === undefined) {
    refuse("The engine is not open.")
    return
  }

  let envelope: Envelope
  try {
    envelope = parseEnvelope(engine.execute(statement, null, { readOnly: true }))
  } catch (error) {
    status.textContent = "refused by the engine"
    status.dataset["done"] = "1"
    out.append(qboxRefusal(`The engine refused the statement: ${String(error)}`))
    return
  }
  if (!isOkEnvelope(envelope)) {
    status.textContent = "refused by the engine"
    status.dataset["done"] = "1"
    out.append(qboxRefusal(`The engine refused the statement: ${String(envelope.error)}`))
    return
  }

  const table = document.createElement("table")
  table.className = "q-table"
  const thead = document.createElement("thead")
  const headRow = document.createElement("tr")
  for (const col of envelope.columns) {
    const th = document.createElement("th")
    th.scope = "col"
    th.textContent = col
    headRow.append(th)
  }
  thead.append(headRow)
  const tbody = document.createElement("tbody")
  for (const row of envelope.rows) {
    const tr = document.createElement("tr")
    for (const col of envelope.columns) {
      const td = document.createElement("td")
      td.textContent = queryCellText(row[col])
      tr.append(td)
    }
    tbody.append(tr)
  }
  table.append(thead, tbody)
  out.append(table)

  const capped = envelope["rowCap"]
  if (capped !== null && capped !== undefined) {
    const cap = document.createElement("p")
    cap.className = "qbox-cap"
    cap.textContent = `The engine capped the answer at ${queryCellText(capped)} rows — the result is short, and it says so.`
    out.prepend(cap)
  }
  const elapsed = envelope.elapsed_ms
  status.textContent = `${fmt(envelope.rows.length)} rows${elapsed === undefined ? "" : ` · ${fmt(elapsed)} ms`}`
  status.dataset["done"] = "1"
}

/* --- the boot ---------------------------------------------------------------- */

/** The store's rows, from the compressed asset beside the page. */
async function fetchPayload(): Promise<Payload> {
  const response = await fetch("./kolofon-store.json.gz")
  if (!response.ok) {
    throw new Error(
      `the store's asset is missing (HTTP ${response.status}) — ` +
        "bake it from the built store: pnpm --filter explorer bake"
    )
  }
  const gz = new Uint8Array(await response.arrayBuffer())
  const stream = new Blob([gz]).stream().pipeThrough(new DecompressionStream("gzip"))
  const text = new TextDecoder().decode(await new Response(stream).arrayBuffer())
  return JSON.parse(text) as Payload
}

async function boot(): Promise<void> {
  const line = $("boot-line")
  try {
    line.textContent = "Reading the store…"
    const payload = await fetchPayload()

    declaredLabels = new Set(payload.meta.model.labels.map((l) => l.label))
    declaredTypes = new Set(payload.meta.model.relations.map((r) => r.type))

    line.textContent = "Starting the engine…"
    const wasmBytes = new Uint8Array(await (await fetch(relateWasmUrl)).arrayBuffer())
    await init(wasmBytes)

    line.textContent = "Loading the store…"
    engine = new RelateDb()
    await loadRows(payload)

    $("masthead-line").textContent =
      `${payload.meta.nodes} nodes, ${payload.meta.relations} relations, ` +
      `${payload.meta.rows} rows — digest ${payload.meta.digest.slice(0, 16)}…`

    line.textContent = "Counting the vault…"
    for (const row of ask(LABEL_COUNTS_STATEMENT).rows) {
      storeCounts.labels.set(String(row["l"] ?? ""), Number(row["c"] ?? 0))
    }
    for (const row of ask(TYPE_COUNTS_STATEMENT).rows) {
      storeCounts.types.set(String(row["t"] ?? ""), Number(row["c"] ?? 0))
    }
    for (const row of ask(PROVENANCE_COUNTS_STATEMENT).rows) {
      storeCounts.origins.set(String(row["o"] ?? "structural"), Number(row["c"] ?? 0))
    }

    line.textContent = "Laying out the desk…"
    buildChips(payload)
    updateSelectionRail()
    wireCanvas()

    line.textContent = "Opening the query book…"
    buildQueryBook(await fetchQueries())

    makeSearch($<HTMLInputElement>("search"), $("search-results"), (pick) => {
      const node = nodeAt(pick.label, pick.name)
      if (node !== undefined) selectNode(node)
    })
    makeSearch($<HTMLInputElement>("path-a"), $("path-a-results"), (pick) => {
      pathA = pick
      updatePathRun()
    })
    makeSearch($<HTMLInputElement>("path-b"), $("path-b-results"), (pick) => {
      pathB = pick
      updatePathRun()
    })
    $("path-run").addEventListener("click", () => {
      void runPath()
    })

    $("hud-in").addEventListener("click", () => {
      const nextK = Math.min(5, cam.k * 1.35)
      cam.x += (canvasWidth / 2) * (1 / cam.k - 1 / nextK)
      cam.y += (canvasHeight / 2) * (1 / cam.k - 1 / nextK)
      cam.k = nextK
      needsRedraw = true
      startLoop()
    })
    $("hud-out").addEventListener("click", () => {
      const nextK = Math.max(0.04, cam.k / 1.35)
      cam.x += (canvasWidth / 2) * (1 / cam.k - 1 / nextK)
      cam.y += (canvasHeight / 2) * (1 / cam.k - 1 / nextK)
      cam.k = nextK
      needsRedraw = true
      startLoop()
    })
    $("hud-fit").addEventListener("click", () => fitView())

    $("card-close").addEventListener("click", () => {
      $("card").hidden = true
    })
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        $("card").hidden = true
        $("qbook").hidden = true
        $("qbook-open").setAttribute("aria-expanded", "false")
      }
    })
    window.addEventListener("resize", () => {
      resizeCanvas()
      needsRedraw = true
      startLoop()
    })

    line.textContent = "Placing the vault…"
    buildPool(payload)

    line.textContent = "Selecting the desk…"
    // A link may carry a desk: #sel= selects the nodes it carries and
    // skips the ones the store does not hold; the seed is the desk a
    // link without a selection opens on.
    let placed = 0
    for (const pick of selectionFromUrl()) {
      const node = nodeAt(pick.label, pick.name)
      if (node === undefined) continue
      selectNode(node)
      placed += 1
    }
    if (placed === 0) {
      const seed = payload.meta.seed
      const node = nodeAt(seed.label, seed.name)
      if (node === undefined) {
        throw new Error(`the seed ${seed.label} ${seed.name} is not in the store`)
      }
      selectNode(node)
    }
    // The desk, not the card, is the first thing the visitor sees: the
    // seed's card opens when they click a node, not before.
    $("card").hidden = true

    // The desk measures itself only once it is on the page: a hidden
    // wrap reads 0×0, and a canvas sized at 0 stays a stretched blank.
    $("boot").hidden = true
    $("desk").hidden = false
    resizeCanvas()
    fitView(drawnState().nodes)
    hudStatus()
    $<HTMLInputElement>("search").focus()
  } catch (error) {
    line.textContent = "The vault could not open."
    $("boot-spinner").hidden = true
    const note = document.createElement("p")
    note.className = "boot-note"
    note.textContent = String(error)
    $("boot").append(note)
  }
}

void boot()
