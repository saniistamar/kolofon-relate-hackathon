/**
 * The catalogue's runtime. It opens the Relate engine inside this
 * file, loads the store's rows into it, and draws the vault.
 *
 * Everything the page shows is an answer the engine gave: the graph is
 * a live query, the counts are the engine's, and the evidence on a
 * relation is the sentence and the span the relation carries.
 */
import init, { RelateDb } from "@relate/relate-wasm"
import { parseEnvelope } from "@relate/relate-wasm/envelope.js"

interface Props {
  readonly [key: string]: string | number | boolean | null
}

interface Payload {
  readonly meta: {
    readonly name: string
    readonly digest: string
    readonly rows: number
    readonly nodes: number
    readonly relations: number
    readonly builtFrom: string
    readonly focus: { readonly label: string; readonly name: string }
    readonly laws: ReadonlyArray<{
      readonly n: number
      readonly text: string
      readonly holds: boolean
      readonly detail: string
    }>
    readonly stages: ReadonlyArray<{
      readonly id: string
      readonly label: string
      readonly count: number
      readonly note: string
    }>
    readonly questions: ReadonlyArray<{
      readonly id: string
      readonly question: string
      readonly statement: string
      readonly rows: number
      readonly columns: ReadonlyArray<string>
      readonly sample: ReadonlyArray<ReadonlyArray<string>>
      readonly reason?: string
    }>
    readonly blocks: ReadonlyArray<{
      readonly id: string
      readonly title: string
      readonly anchors: ReadonlyArray<{
        readonly claim: string
        readonly hit: boolean
        readonly evidence: ReadonlyArray<string>
        readonly reason?: string
      }>
    }>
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

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T

/** One inline block: base64, gzip when the bytes say so. */
async function decodeBlock(id: string): Promise<Uint8Array> {
  const text = $(id).textContent ?? ""
  const binary = atob(text.trim())
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  if (bytes[0] === 0x1f && bytes[1] === 0x8b) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))
    return new Uint8Array(await new Response(stream).arrayBuffer())
  }
  return bytes
}

let engine: RelateDb | undefined

/** One statement, the engine's own envelope, the rows as objects. */
function ask(statement: string, params?: Record<string, unknown>): {
  columns: ReadonlyArray<string>
  rows: ReadonlyArray<Record<string, unknown>>
  error: string | null
} {
  if (engine === undefined) throw new Error("the engine is not open")
  const envelope = parseEnvelope(
    engine.execute(statement, params === undefined ? null : JSON.stringify(params))
  )
  if (envelope.error !== null && envelope.error !== undefined) {
    return { columns: [], rows: [], error: String(envelope.error) }
  }
  return { columns: envelope.columns, rows: envelope.rows as ReadonlyArray<Record<string, unknown>>, error: null }
}

/** The rows into the engine: nodes by label, then relations by shape. */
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
    const key = `${relation.type}|${relation.fromLabel}|${relation.toLabel}`
    const shape = shapes.get(key) ?? { type: relation.type, from: relation.fromLabel, to: relation.toLabel, rows: [] }
    shape.rows.push(relation)
    shapes.set(key, shape)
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

/* --- the tray: the graph, drawn ------------------------------------- */

interface Drawn {
  readonly label: string
  readonly name: string
  readonly x: number
  readonly y: number
  readonly hub: boolean
  readonly relation?: {
    readonly type: string
    readonly props: Props
  } | undefined
}

let drawn: Array<Drawn> = []

const NODE_FILL = "#fafaf9"
const NODE_STROKE = "#1b1c1e"
const HUB_FILL = "#1b1c1e"
const RELATION_STROKE = "#b9bcbb"
const RELATION_INK = "#3b5f92"

function layout(nodes: ReadonlyArray<{ label: string; name: string; props: Props }>): {
  nodes: Array<{ label: string; name: string; props: Props; x: number; y: number }>
  relations: Array<{ type: string; from: string; to: string; props: Props }>
} {
  const hub = nodes[0]
  const others = nodes.slice(1)
  const cx = 0.5
  const cy = 0.5
  const radius = 0.44
  const placed = [
    { label: hub?.label ?? "Manuscript", name: hub?.name ?? "", props: hub?.props ?? {}, x: cx, y: cy }
  ]
  const relations: Array<{ type: string; from: string; to: string; props: Props }> = []
  // The angle comes from the spoke's place among all spokes. A per-type
  // counter stacks every single-count type on one ray, where a grey
  // line overdraws a blue one; the ring still alternates by three so
  // the wreath keeps its depth.
  for (let index = 0; index < others.length; index++) {
    const node = others[index]!
    const type = String(node.props["relationType"] ?? node.label)
    const total = others.length
    const angle = (index / Math.max(total, 1)) * Math.PI * 2 - Math.PI / 2
    const ring = radius * (0.78 + 0.22 * ((index % 3) / 2))
    placed.push({
      label: node.label,
      name: node.name,
      props: node.props,
      x: cx + Math.cos(angle) * ring,
      y: cy + Math.sin(angle) * ring * 0.72
    })
    relations.push({ type, from: hub?.name ?? "", to: node.name, props: node.props })
  }
  return { nodes: placed, relations }
}

function drawTray(payload: Payload): void {
  const canvas = $<HTMLCanvasElement>("tray-canvas")
  const wrap = canvas.parentElement as HTMLElement
  const ratio = window.devicePixelRatio || 1
  const width = wrap.clientWidth
  const height = wrap.clientHeight
  canvas.width = Math.max(1, Math.round(width * ratio))
  canvas.height = Math.max(1, Math.round(height * ratio))
  const ctx = canvas.getContext("2d")
  if (ctx === null) return
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.clearRect(0, 0, width, height)

  // r.origin and type(r) ride as their own columns: the provenance
  // colour and the specimen card must read one explicit column, and
  // the engine's envelope does not carry a cell keyed "type".
  const statement = payload.meta.focus.label === "Manuscript"
    ? "MATCH (m:Manuscript {name: $n})-[r]->(x) RETURN labels(x)[0] AS label, x.name AS name, type(r) AS relType, r.origin AS origin, properties(r) AS props ORDER BY relType, name"
    : "MATCH (m {name: $n})-[r]->(x) RETURN labels(m)[0] AS label, x.name AS name, type(r) AS relType, r.origin AS origin, properties(r) AS props ORDER BY relType, name"
  const answer = ask(statement, { n: payload.meta.focus.name })
  const rows = answer.rows.map((row) => ({
    label: String(row["label"]),
    name: String(row["name"]),
    props: (row["props"] ?? {}) as Props,
    relationType: String(row["relType"]),
    origin: typeof row["origin"] === "string" ? row["origin"] : ""
  })) as Array<{ label: string; name: string; props: Props; relationType: string; origin: string }>

  const shape = layout([
    { label: payload.meta.focus.label, name: payload.meta.focus.name, props: {} },
    ...rows.map((row) => ({
      label: row.label,
      name: row.name,
      props: { ...row.props, relationType: row.relationType, ...(row.origin === "" ? {} : { origin: row.origin }) }
    }))
  ])

  drawn = shape.nodes.map((node, index) => ({
    label: node.label,
    name: node.name,
    x: node.x * width,
    y: node.y * height,
    hub: index === 0,
    relation: index === 0 ? undefined : { type: String(node.props["relationType"]), props: node.props }
  }))

  // Every drawn node gets a focusable control at its coordinates:
  // keyboard focus reaches the graph and opens the same card a click
  // does. Rebuilt with the layout, so a resize keeps them on their
  // nodes.
  const controls = $("tray-nodes")
  controls.innerHTML = ""
  for (const node of drawn) {
    const button = document.createElement("button")
    button.type = "button"
    button.className = node.hub ? "tray-node hub" : "tray-node"
    button.style.left = `${node.x}px`
    button.style.top = `${node.y}px`
    button.setAttribute("aria-label", node.hub
      ? `${node.label} ${node.name}`
      : `${node.name} — ${node.relation?.type ?? ""}`)
    button.addEventListener("click", () => showCard(node))
    button.addEventListener("focus", () => showCard(node))
    controls.append(button)
  }

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches
  const started = performance.now()
  const duration = reduced ? 0 : 900

  const frame = (now: number): void => {
    const t = duration === 0 ? 1 : Math.min(1, (now - started) / duration)
    const ease = 1 - Math.pow(1 - t, 3)
    ctx.clearRect(0, 0, width, height)

    for (const node of drawn) {
      if (node.hub) continue
      const hub = drawn[0]!
      // A relation a model read wears the pencil mark; a relation a
      // column states is plain. The colour reads r.origin, the column
      // the tray statement returns explicitly, and the specimen card
      // reads the same column.
      const read = node.relation?.props["origin"] === "inferred"
      ctx.strokeStyle = read ? RELATION_INK : RELATION_STROKE
      ctx.lineWidth = read ? 1.3 : 1
      ctx.beginPath()
      ctx.moveTo(hub.x, hub.y)
      ctx.lineTo(hub.x + (node.x - hub.x) * ease, hub.y + (node.y - hub.y) * ease)
      ctx.stroke()
    }

    for (const node of drawn) {
      const radius = node.hub ? 9 : 5
      ctx.beginPath()
      ctx.arc(node.x, node.y, radius, 0, Math.PI * 2)
      ctx.fillStyle = node.hub ? HUB_FILL : NODE_FILL
      ctx.globalAlpha = ease
      ctx.fill()
      ctx.globalAlpha = 1
      ctx.strokeStyle = NODE_STROKE
      ctx.lineWidth = node.hub ? 1.4 : 1
      ctx.stroke()
    }

    ctx.globalAlpha = ease
    ctx.font = '11px "Courier Prime", monospace'
    ctx.fillStyle = "#1b1c1e"
    ctx.textAlign = "center"
    // A label is drawn only where it fits: the catalogue's own rule —
    // one field per line, nothing over another field.
    const placed: Array<[number, number, number, number]> = []
    for (const node of drawn) {
      const label = node.name.length > 26 ? node.name.slice(0, 24) + "…" : node.name
      const half = ctx.measureText(label).width / 2 + 3
      // A field stays inside the card: the label is pulled back rather
      // than cut off at the edge.
      const x = Math.min(Math.max(node.x, half + 4), width - half - 4)
      const box: [number, number, number, number] = [x - half, node.y + 8, half * 2, 13]
      const clashes = placed.some((other) =>
        box[0] < other[0] + other[2] && box[0] + box[2] > other[0] &&
        box[1] < other[1] + other[3] && box[1] + box[3] > other[1]
      )
      if (clashes && !node.hub) continue
      placed.push(box)
      // The label sits on the card, not under a spoke: a halo of the
      // stock colour first, then the ink.
      const labelY = node.y + (node.hub ? 22 : 17)
      ctx.lineWidth = 3
      ctx.strokeStyle = "#fafaf9"
      ctx.strokeText(label, x, labelY)
      ctx.fillText(label, x, labelY)
    }
    ctx.globalAlpha = 1
    ctx.textAlign = "left"

    if (t < 1) requestAnimationFrame(frame)
    else document.body.dataset["ready"] = "true"
  }
  requestAnimationFrame(frame)

  const counts = new Map<string, number>()
  for (const row of rows) counts.set(row.relationType, (counts.get(row.relationType) ?? 0) + 1)
  const summary = [...counts.entries()].map(([type, n]) => `${type} ${n}`).join(" · ")
  $("tray-sub").textContent = `${payload.meta.focus.name} — ${summary}`
}

/* --- the specimen card ---------------------------------------------- */

function fieldRows(props: Props, skip: ReadonlyArray<string>): Array<[string, string]> {
  return Object.keys(props)
    .filter((key) => !skip.includes(key))
    .sort()
    .map((key) => [key, String(props[key] ?? "")])
}

function showCard(node: Drawn): void {
  const card = $("card")
  card.hidden = false
  $("card-name").textContent = node.name
  $("card-kind").textContent = node.hub
    ? node.label
    : `${node.label} — ${node.relation?.type ?? ""}`
  const fields = $("card-fields")
  fields.innerHTML = ""
  const props = node.hub ? {} : (node.relation?.props ?? {})
  const rows: Array<[string, string]> = node.hub ? [] : fieldRows(props, ["sentence", "spanStart", "spanEnd", "spanSource"])
  for (const [key, value] of rows) {
    const dt = document.createElement("dt")
    dt.textContent = key
    const dd = document.createElement("dd")
    dd.textContent = value
    fields.append(dt, dd)
  }
  if (rows.length === 0) {
    const dt = document.createElement("dt")
    dt.textContent = "in the store"
    const dd = document.createElement("dd")
    dd.textContent = `${node.label} node`
    fields.append(dt, dd)
  }

  const note = $("card-note")
  note.innerHTML = ""
  const sentence = props["sentence"]
  if (typeof sentence === "string" && sentence.length > 0) {
    const p = document.createElement("p")
    const start = Number(props["spanStart"] ?? -1)
    const end = Number(props["spanEnd"] ?? -1)
    const isRead = props["origin"] === "inferred"
    if (isRead && start >= 0 && end > start && end <= sentence.length) {
      p.append(document.createTextNode(sentence.slice(0, start)))
      const span = document.createElement("span")
      span.className = "span"
      span.textContent = sentence.slice(start, end)
      p.append(span, document.createTextNode(sentence.slice(end)))
    } else {
      p.textContent = sentence
    }
    note.append(p)
    const where = document.createElement("p")
    where.className = isRead ? "origin-read" : "origin-decided"
    where.textContent = isRead
      ? `read from the prose — the span is marked; confidence ${String(props["confidence"] ?? "")}`
      : `stated by a column — ${String(props["field"] ?? "")} in ${String(props["table"] ?? "")}`
    note.append(where)
  } else {
    const p = document.createElement("p")
    p.textContent = node.hub
      ? "The hub of the vault: every relation in the store runs from a manuscript."
      : "A relation the catalogue states by a column; there is no sentence behind it."
    note.append(p)
  }
}

/* --- the drawers ------------------------------------------------------ */

function fillRail(payload: Payload): void {
  const list = $("rail-list")
  list.innerHTML = ""
  const drawers: Array<{ id: string; label: string; count: number; note: string }> = [
    ...payload.meta.stages,
    { id: "laws", label: "The laws", count: payload.meta.laws.length, note: "" },
    { id: "questions", label: "The questions", count: payload.meta.questions.length, note: "" },
    { id: "blocks", label: "The story", count: payload.meta.blocks.length, note: "" }
  ]
  for (const drawer of drawers) {
    const item = document.createElement("li")
    const button = document.createElement("button")
    button.className = "rail-tab"
    button.type = "button"
    button.setAttribute("aria-current", "false")
    button.dataset["drawer"] = drawer.id
    const label = document.createElement("span")
    label.textContent = drawer.label
    const count = document.createElement("span")
    count.className = "rail-count"
    count.textContent = String(drawer.count)
    button.append(label, count)
    button.addEventListener("click", () => openDrawer(drawer.id, payload))
    item.append(button)
    list.append(item)
  }
}

function openDrawer(id: string, payload: Payload): void {
  const drawer = $("drawer")
  drawer.hidden = false
  const body = $("drawer-body")
  body.innerHTML = ""
  // The opened drawer's tab carries the styled current state; the
  // others lose it.
  for (const tab of document.querySelectorAll(".rail-tab")) tab.setAttribute("aria-current", "false")
  document.querySelector(`.rail-tab[data-drawer="${CSS.escape(id)}"]`)?.setAttribute("aria-current", "true")

  const paragraph = (text: string): void => {
    const p = document.createElement("p")
    p.textContent = text
    body.append(p)
  }

  if (id === "laws") {
    $("drawer-title").textContent = "The laws"
    for (const law of payload.meta.laws) {
      const row = document.createElement("div")
      row.className = "law"
      const n = document.createElement("span")
      n.className = "law-n"
      n.textContent = String(law.n)
      const text = document.createElement("p")
      text.className = "law-text"
      text.textContent = law.text
      const state = document.createElement("span")
      state.className = "law-state"
      state.dataset["holds"] = String(law.holds)
      state.textContent = law.holds ? "holds" : "fails"
      row.append(n, text, state)
      body.append(row)
      if (law.detail !== "") {
        const detail = document.createElement("p")
        detail.className = "q-body"
        detail.textContent = law.detail
        body.append(detail)
      }
    }
    return
  }

  if (id === "questions") {
    $("drawer-title").textContent = "The questions"
    for (const question of payload.meta.questions) {
      const wrap = document.createElement("div")
      wrap.className = "q"
      const head = document.createElement("div")
      head.className = "q-head"
      const qid = document.createElement("span")
      qid.className = "q-id"
      qid.textContent = question.id
      const text = document.createElement("p")
      text.className = "q-question"
      text.textContent = question.question
      head.append(qid, text)
      const body2 = document.createElement("p")
      body2.className = "q-body"
      body2.textContent = `${question.rows} rows — ${question.statement}`
      wrap.append(head, body2)
      const answer = sampleTable(question)
      if (answer !== null) wrap.append(answer)
      if (question.reason !== undefined && question.reason !== "") {
        const why = document.createElement("p")
        why.className = "q-why"
        why.textContent = question.reason
        wrap.append(why)
      }
      body.append(wrap)
    }
    return
  }

  if (id === "blocks") {
    $("drawer-title").textContent = "The story"
    for (const block of payload.meta.blocks) {
      // One heading per block: an element is moved by append, so a
      // reused heading would leave every block but the last untitled.
      const heading = document.createElement("h3")
      heading.textContent = `${block.id} — ${block.title}`
      body.append(heading)
      for (const anchor of block.anchors) {
        const p = document.createElement("p")
        const mark = document.createElement("span")
        mark.className = "anchor-mark"
        mark.dataset["hit"] = String(anchor.hit)
        mark.textContent = anchor.hit ? "hit" : "miss"
        p.append(mark, document.createTextNode(anchor.claim))
        if (!anchor.hit && anchor.reason !== undefined) {
          const why = document.createElement("span")
          why.className = "q-why"
          why.textContent = ` — ${anchor.reason}`
          p.append(why)
        }
        body.append(p)
        for (const line of anchor.evidence) {
          const evidence = document.createElement("p")
          evidence.className = "q-body"
          evidence.textContent = line
          body.append(evidence)
        }
      }
    }
    return
  }

  const stage = payload.meta.stages.find((entry) => entry.id === id)
  $("drawer-title").textContent = stage?.label ?? id
  if (stage !== undefined) {
    const heading = document.createElement("h3")
    heading.textContent = `${stage.count}`
    body.append(heading)
    paragraph(stage.note)
  }
}

/* --- the ask box ------------------------------------------------------ */

/** A question's answer, as its own columns and sample rows. Render only:
 * the payload already carries them; this just puts them on the page. */
function sampleTable(question: Payload["meta"]["questions"][number]): HTMLElement | null {
  if (question.sample.length === 0) return null
  const wrap = document.createElement("div")
  wrap.className = "q-sample"
  const table = document.createElement("table")
  const head = document.createElement("tr")
  for (const column of question.columns) {
    const th = document.createElement("th")
    th.textContent = column
    head.append(th)
  }
  table.append(head)
  for (const row of question.sample) {
    const tr = document.createElement("tr")
    for (const cell of row) {
      const td = document.createElement("td")
      td.textContent = cell
      tr.append(td)
    }
    table.append(tr)
  }
  wrap.append(table)
  return wrap
}

function renderAnswer(element: HTMLElement, columns: ReadonlyArray<string>, rows: ReadonlyArray<Record<string, unknown>>, error: string | null): void {
  element.innerHTML = ""
  if (error !== null) {
    const p = document.createElement("p")
    p.className = "q-why"
    p.textContent = error
    element.append(p)
    return
  }
  const table = document.createElement("table")
  const head = document.createElement("tr")
  for (const column of columns) {
    const th = document.createElement("th")
    th.textContent = column
    head.append(th)
  }
  table.append(head)
  for (const row of rows.slice(0, 50)) {
    const tr = document.createElement("tr")
    for (const column of columns) {
      const td = document.createElement("td")
      const value = row[column]
      td.textContent = value === null || value === undefined ? "" : String(value)
      tr.append(td)
    }
    table.append(tr)
  }
  element.append(table)
  if (rows.length > 50) {
    const p = document.createElement("p")
    p.className = "q-body"
    p.textContent = `${rows.length} rows — the first 50 are shown.`
    element.append(p)
  }
}

/* --- the boot --------------------------------------------------------- */

async function boot(): Promise<void> {
  const line = $("boot-line")
  try {
    line.textContent = "Reading the engine…"
    const wasmBytes = await decodeBlock("kolofon-wasm")
    const payloadBytes = await decodeBlock("kolofon-payload")
    const payload = JSON.parse(new TextDecoder().decode(payloadBytes)) as Payload

    line.textContent = "Starting the engine…"
    await init(wasmBytes)

    line.textContent = "Loading the store…"
    engine = new RelateDb()
    await loadRows(payload)

    $("masthead-line").textContent =
      `${payload.meta.nodes} nodes, ${payload.meta.relations} relations, ` +
      `${payload.meta.rows} rows — digest ${payload.meta.digest.slice(0, 16)}…`

    $("boot").hidden = true
    $("desk").hidden = false

    drawTray(payload)
    fillRail(payload)

    const canvas = $<HTMLCanvasElement>("tray-canvas")
    canvas.addEventListener("click", (event) => {
      const box = canvas.getBoundingClientRect()
      const x = event.clientX - box.left
      const y = event.clientY - box.top
      let best: Drawn | undefined
      let bestDistance = 14
      for (const node of drawn) {
        const distance = Math.hypot(node.x - x, node.y - y)
        if (distance < bestDistance) {
          best = node
          bestDistance = distance
        }
      }
      if (best !== undefined) {
        showCard(best)
      }
    })

    $("card-close").addEventListener("click", () => {
      $("card").hidden = true
    })
    $("drawer-close").addEventListener("click", () => {
      $("drawer").hidden = true
      for (const tab of document.querySelectorAll(".rail-tab")) tab.setAttribute("aria-current", "false")
    })
    $("ask-form").addEventListener("submit", (event) => {
      event.preventDefault()
      const input = $<HTMLInputElement>("ask")
      const answer = $("ask-answer")
      answer.hidden = false
      if (input.value.trim() === "") {
        answer.textContent = "Ask the store a question in Cypher."
        return
      }
      const result = ask(input.value)
      renderAnswer(answer, result.columns, result.rows, result.error)
    })
    window.addEventListener("resize", () => drawTray(payload))
  } catch (error) {
    line.textContent = "The catalogue could not open."
    const note = document.createElement("p")
    note.className = "boot-note"
    note.textContent = String(error)
    $("boot").append(note)
  }
}

void boot()
