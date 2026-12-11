/* The plate: an orthographic projection of the palm-leaf block of
   Add MS 12277, drawn on a canvas from the catalogue's own numbers —
   63 leaves, each 35 by 280 millimetres, four lines to a leaf, two
   carved wooden covers, three holes, a binding cord. Centimetre
   proportions are normalised to a leaf width of one: a leaf spans
   eight units by one. The textures are procedural; the page bundles
   no photograph of the manuscript and no font for its script.

   The motion numbers are the ones the design sheet carries. Reduced
   motion freezes the drift and the opening still answers to scroll. */

const { sin, cos, min } = Math

interface RNG {
  (): number
}

function rng(seed: number): RNG {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function surface(w: number, h: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas")
  canvas.width = w
  canvas.height = h
  const g = canvas.getContext("2d")
  if (!g) throw new Error("no 2d context")
  return g
}

/* Procedural marks in the rhythm of a written line. They quote no text:
   the about sheet says so, and the page bundles no Balinese face.
   The rows follow the row's own count of writing lines. */
function marks(g: CanvasRenderingContext2D, r: RNG, W: number, lines: number, holeCount: number): void {
  const firstBase = 57
  const lastBase = 246
  const step = lines > 1 ? (lastBase - firstBase) / (lines - 1) : 0
  const middle = Math.floor((lines - 1) / 2)
  const clearRows = new Set([middle, middle + 1])
  g.fillStyle = "#241e15"
  for (let row = 0; row < lines; row++) {
    let x = 80 + r() * 24
    const baseY = firstBase + row * step
    while (x < W - 116) {
      const width = 14 + r() * 26
      const height = 30 + r() * 14
      if (clearRows.has(row)) {
        const positions = holePositions(holeCount)
        const blocking = positions.some((hx) => x < hx + 56 && x + width > hx - 52)
        if (blocking) {
          x = positions[positions.length - 1]! + 56 + 6
          continue
        }
      }
      const y = baseY + 3 * sin(x * 0.03) + r() * 3
      const tilt = r() * 0.08 - 0.04
      g.save()
      g.translate(x, y)
      g.rotate(tilt)
      g.lineWidth = 3 + r() * 2
      g.strokeStyle = "#241e15"
      g.lineCap = "round"
      /* the stem */
      g.beginPath()
      g.moveTo(width / 2, -height * 0.55)
      g.lineTo(width / 2, height * 0.45)
      g.stroke()
      /* the bowls, one to three, hung on the stem */
      const bowls = 1 + Math.floor(r() * 3)
      for (let b = 0; b < bowls; b++) {
        const by = -height * 0.4 + (b * height) / 3.2
        const bw = width * (0.36 + r() * 0.3)
        g.beginPath()
        if (r() > 0.5) g.arc(bw * 0.6, by, bw * 0.5, -0.6, 2.4)
        else g.ellipse(bw * 0.5, by, bw * 0.55, bw * 0.34, r() * 0.6 - 0.3, 0, 2 * Math.PI)
        g.stroke()
      }
      /* a vowel mark above or below, sometimes */
      if (r() > 0.55) {
        const above = r() > 0.5
        g.beginPath()
        g.moveTo(width * 0.2, above ? -height * 0.72 : height * 0.6)
        g.lineTo(width * 0.2 + 8 + r() * 8, above ? -height * 0.86 : height * 0.72)
        g.stroke()
      }
      g.restore()
      x += width + 6 + r() * 10
    }
  }
}

function leafTexture(seed: number, lines: number, holeCount: number): HTMLCanvasElement {
  const W = 2400
  const H = 300
  const g = surface(W, H)
  const r = rng(seed)
  g.fillStyle = "#f3e8d0"
  g.fillRect(0, 0, W, H)
  marks(g, r, W, lines, holeCount)
  /* With one line per leaf there is nothing to space, so the leaf
     renders no rule lines rather than NaN (F4). */
  if (lines > 1) {
    for (let j = 0; j < lines; j++) {
      const baseY = 57 + (j * (246 - 57)) / (lines - 1)
      g.fillStyle = "#1d161363"
      g.fillRect(25, baseY + 20, 2350, 1.3)
    }
  }
  for (let j = 0; j < 2400; j++) {
    g.fillStyle = "#31211571"
    g.fillRect(r() * W, r() > 0.5 ? r() ** 4 * 20 : H - r() ** 4 * 20, r() * 24, 1 + r() * 3)
  }
  const shade = g.createLinearGradient(0, 0, 0, H)
  shade.addColorStop(0, "#30251e69")
  shade.addColorStop(0.22, "#4031200c")
  shade.addColorStop(1, "#ffffff00")
  g.fillStyle = shade
  g.fillRect(0, 0, W, H)
  holes(g, holeCount)
  g.strokeStyle = "#211e18"
  g.lineWidth = 6
  g.strokeRect(1, 1, W - 2, H - 2)
  return g.canvas
}

/* The holes the row declares: the designer's three sit where the
   original sits; other counts spread evenly between the ends. */
function holePositions(count: number): number[] {
  if (count === 3) return [156, 1200, 2244]
  if (count === 1) return [1200]
  if (count < 1) return []
  const first = 156
  const last = 2244
  return Array.from({ length: count }, (_, i) => first + (i * (last - first)) / (count - 1))
}

function holes(g: CanvasRenderingContext2D, count: number): void {
  for (const x of holePositions(count)) {
    for (const [radius, color] of [
      [25, "#221f18"],
      [22, "#f7ebd3"],
      [18, "#191712"],
    ] as [number, string][]) {
      g.beginPath()
      g.arc(x, 150, radius, 0, 2 * Math.PI)
      g.fillStyle = color
      g.fill()
    }
  }
}

function edgeTexture(seed: number, plies: number): HTMLCanvasElement {
  const W = 2400
  const H = 192
  const g = surface(W, H)
  const r = rng(seed)
  g.fillStyle = "#27221c"
  g.fillRect(0, 0, W, H)
  for (let j = 0; j < plies; j++) {
    const y = (j * H) / plies
    g.strokeStyle = ["#e7d9bd", "#faeed3", "#887965", "#b2a78e"][Math.floor(r() * 4)] ?? "#e7d9bd"
    g.lineWidth = 0.8 + r() * 1.9
    g.beginPath()
    g.moveTo(0, y)
    for (let x = 0; x <= W; x += 40) g.lineTo(x, y + 1.55 * sin(x * 0.013 + j * 0.3) + r() * 1.8)
    g.stroke()
  }
  for (let i = 0; i < 8400; i++) {
    const x = r() * W
    const y = r() * H
    g.strokeStyle = r() > 0.33 ? "#15120fc2" : "#f1ebd2aa"
    g.lineWidth = 0.35 + r() * 1.4
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + r() * 122, y + r() * 4 - 2)
    g.stroke()
  }
  return g.canvas
}

/* A carved cover, drawn: dark filigree on cream, with the row's holes. */
function coverTexture(seed: number, holeCount: number): HTMLCanvasElement {
  const W = 2400
  const H = 300
  const g = surface(W, H)
  const r = rng(seed)
  g.fillStyle = "#f3e8d0"
  g.fillRect(0, 0, W, H)
  g.save()
  g.strokeStyle = "#2a2318"
  g.fillStyle = "#2a2318"
  g.lineCap = "round"
  const ornament = (cx: number, cy: number, radius: number, petals: number): void => {
    for (let p = 0; p < petals; p++) {
      const a = (p / petals) * 2 * Math.PI + r() * 0.12
      const pr = radius * (0.4 + r() * 0.34)
      g.lineWidth = 4 + r() * 5
      g.beginPath()
      g.arc(cx + cos(a) * radius * 0.42, cy + sin(a) * radius * 0.42, pr, a - 1.1, a + 1.1)
      g.stroke()
    }
    g.lineWidth = 5
    g.beginPath()
    g.arc(cx, cy, radius * 0.2, 0, 2 * Math.PI)
    g.stroke()
  }
  const clusters = 9
  for (let c = 0; c < clusters; c++) {
    const cx = 200 + (c * (W - 400)) / (clusters - 1) + (r() - 0.5) * 90
    const cy = 40 + r() * (H - 90)
    ornament(cx, cy, 60 + r() * 66, 6 + Math.floor(r() * 5))
    /* vines running out of the rosette */
    for (let v = 0; v < 3; v++) {
      g.lineWidth = 2.6 + r() * 2.4
      g.beginPath()
      let x = cx
      let y = cy
      g.moveTo(x, y)
      for (let s = 0; s < 5; s++) {
        x += (r() - 0.5) * 220
        y += (r() - 0.5) * 130
        g.quadraticCurveTo(x + (r() - 0.5) * 60, y + (r() - 0.5) * 60, x, y)
      }
      g.stroke()
    }
  }
  g.restore()
  for (let j = 0; j < 1600; j++) {
    g.fillStyle = "#31211571"
    g.fillRect(r() * W, r() > 0.5 ? r() ** 4 * 20 : H - r() ** 4 * 20, r() * 24, 1 + r() * 3)
  }
  holes(g, holeCount)
  g.strokeStyle = "#211e18"
  g.lineWidth = 6
  g.strokeRect(1, 1, W - 2, H - 2)
  return g.canvas
}

/* The plate reads what the catalogue row carries (F4); the designer's
   constants — 63 leaves, 35 by 280 millimetres, 4 lines, 3 holes —
   are the fallback for a bake that does not carry the row. */
export interface PlateOptions {
  leaves?: number
  leafMm?: [number, number]
  linesPerLeaf?: number
  holes?: number
}

export function initPlate(canvas: HTMLCanvasElement, still: boolean, spec?: PlateOptions): () => void {
  const leavesCount = spec?.leaves ?? 63
  const lines = spec?.linesPerLeaf ?? 4
  const holeCount = spec?.holes ?? 3
  const leafRatio = spec?.leafMm ? spec.leafMm[1] / spec.leafMm[0] : 8
  const context = canvas.getContext("2d")
  if (!context) throw new Error("no 2d context")
  const ctx: CanvasRenderingContext2D = context
  let width = 0
  let height = 0
  let dpr = 1
  let frame = 0
  let prev = -100
  let mouseX = 0
  let mouseY = 0
  let px = 0
  let py = 0
  let dirty = true
  let ended = false
  const leaves = [2, 5, 8, 23].map((n) => leafTexture(n * 7919, lines, holeCount))
  const top = coverTexture(104729, holeCount)
  const edge = edgeTexture(15485863, leavesCount)
  canvas.classList.add("ready")

  function resize(): void {
    width = canvas.clientWidth
    height = canvas.clientHeight
    dpr = min(2, window.devicePixelRatio || 1)
    canvas.width = Math.max(1, Math.round(width * dpr))
    canvas.height = Math.max(1, Math.round(height * dpr))
    dirty = true
  }
  resize()

  function pointer(e: PointerEvent): void {
    mouseX = e.clientX / width - 0.5
    mouseY = e.clientY / height - 0.5
  }
  const change = (): void => {
    dirty = true
  }
  window.addEventListener("resize", resize)
  window.addEventListener("scroll", change, { passive: true })
  window.addEventListener("pointermove", pointer)

  const clamp = (x: number) => min(1, Math.max(0, x))
  const smooth = (x: number) => {
    const c = clamp(x)
    return c * c * (3 - 2 * c)
  }

  function draw(time: number): void {
    frame = requestAnimationFrame(draw)
    if ((!dirty && (still || window.scrollY > height || time - prev < 40)) || document.hidden) return
    dirty = false
    prev = time
    const w = width
    const h = height
    const small = w < 730
    const s = window.scrollY / h
    const move = still ? 0 : s
    const t = still ? 0 : time * 0.00056
    px += ((still ? 0 : mouseX) - px) * 0.07
    py += ((still ? 0 : mouseY) - py) * 0.07
    const shift = smooth((move - 0.08) / 0.94)
    const exit = smooth((s - 0.15) / 0.76)
    const outro = smooth(1 - (document.documentElement.scrollHeight - window.scrollY - h) / h)
    const a = move * 1.11
    const open = 0.41 + 0.025 * sin(t) + smooth(move * 1.18) * (0.39 + 0.35 * sin(a * 0.83))
    const zAngle = 0.07 + sin(t * 0.68) * 0.008 + px * 0.047 + shift * (0.55 * sin(a * 0.56) + 0.27)
    const yaw = 0.37 + 0.016 * sin(t * 0.46) + 0.08 * px + 0.5 * shift * sin(a * 0.5)
    const el = 0.69 + 0.018 * cos(t) + 0.095 * py + shift * (0.37 + 0.27 * cos(a * 0.77))
    const scale = ((small ? min(w * 0.875, h * 0.61) : min(w * 0.624, h * 0.97)) / leafRatio) * (1 + shift * (0.36 + 0.19 * cos(a)))
    const cx = w * (0.5 + shift * (0.34 * sin(a * 0.48) - 0.1) * (1 - outro))
    const cy = h * ((small ? 0.621 : 0.668) + shift * (0.25 * cos(a * 0.58) * (1 - outro) + 0.23 * outro)) + scale * 0.038 * sin(t)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.clearRect(0, 0, w, h)
    canvas.style.opacity = String(1 - 0.953 * exit + 0.05 * outro)
    ctx.translate(cx, cy)
    ctx.scale(scale, scale)
    ctx.rotate(zAngle)
    const p = (x: number, y: number, z: number): [number, number] => [
      x * cos(yaw) + y * sin(yaw),
      (-x * sin(yaw) + y * cos(yaw)) * sin(el) - z * cos(el),
    ]
    function poly(points: [number, number][], fill: string | null, stroke = "#231e17", lw = 0.012): void {
      ctx.beginPath()
      points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
      ctx.closePath()
      if (fill) {
        ctx.fillStyle = fill
        ctx.fill()
      }
      if (stroke) {
        ctx.strokeStyle = stroke
        ctx.lineWidth = lw
        ctx.stroke()
      }
    }
    function map(img: HTMLCanvasElement, A: [number, number], B: [number, number], C: [number, number]): void {
      ctx.save()
      ctx.transform(
        (B[0] - A[0]) / img.width,
        (B[1] - A[1]) / img.width,
        (C[0] - A[0]) / img.height,
        (C[1] - A[1]) / img.height,
        A[0],
        A[1],
      )
      ctx.drawImage(img, 0, 0)
      ctx.restore()
    }
    function cord(path: Path2D, size = 0.032): void {
      ctx.save()
      ctx.lineCap = "round"
      ctx.lineJoin = "round"
      for (const [color, factor, offset] of [
        ["#802518", 1.15, 0],
        ["#c53d25", 0.88, -0.002],
        ["#f68d5a", 0.22, -0.008],
      ] as [string, number, number][]) {
        ctx.save()
        ctx.translate(0, offset)
        ctx.strokeStyle = color
        ctx.lineWidth = size * factor
        ctx.stroke(path)
        ctx.restore()
      }
      ctx.setLineDash([0.008, 0.033])
      ctx.lineWidth = size * 0.95
      ctx.strokeStyle = "#60130981"
      ctx.stroke(path)
      ctx.restore()
    }
    const yTop = -0.2 - open * 1.13
    const zTop = 0.56 + open * 0.62
    const L = p(-leafRatio * 0.435, yTop, zTop)
    const R = p(leafRatio * 0.435, yTop, zTop)
    function tail(start: [number, number], side: number): void {
      ctx.save()
      ctx.translate(start[0], start[1])
      ctx.scale(side, 1)
      const u = new Path2D()
      const d = sin(t * 0.8) * 0.08
      u.moveTo(0, 0)
      if (side < 0) {
        u.bezierCurveTo(0.4, -0.7, 1.4, -1.0 + d, 2.2, -0.5)
        u.bezierCurveTo(3.4, 0.2, 4.6, -0.9 + d, 6.4, -0.3)
        u.bezierCurveTo(7.6, 0.1, 9.0, -1.1 + d, 12, -0.6)
      } else {
        u.bezierCurveTo(0.7, -0.6, 1.6, 0.3 + d, 2.6, -0.2)
        u.bezierCurveTo(3.8, -1.0, 5.2, 0.4 + d, 7.2, -0.1)
        u.bezierCurveTo(8.6, -0.5, 10.0, 0.9 + d, 12, 0.3)
      }
      cord(u, 0.026)
      ctx.restore()
    }
    tail(L, -1)
    tail(R, 1)
    function board(y: number, z: number, thickness: number, tex: HTMLCanvasElement, wood = false, tilt = 0, fan = 0): (x: number, b: number) => [number, number] {
      const X = wood ? leafRatio * 0.5075 : leafRatio / 2
      const Y = wood ? 0.527 : 0.5
      const v = (x: number, b: number, d = 0): [number, number] =>
        p(x * cos(fan) - b * sin(fan), y + b * cos(fan) * cos(tilt) + x * sin(fan), z + d - b * sin(tilt))
      const A = v(-X, -Y)
      const B = v(X, -Y)
      const C = v(-X, Y)
      const D = v(X, Y)
      const Cb = v(-X, Y, -thickness)
      const Db = v(X, Y, -thickness)
      const sign = yaw + fan > 0 ? -1 : 1
      const side = [v(sign * X, -Y), v(sign * X, Y), v(sign * X, Y, -thickness), v(sign * X, -Y, -thickness)]
      poly(side, "#393329")
      if (thickness > 0.04) {
        map(edge, side[0] ?? [0, 0], side[1] ?? [0, 0], side[3] ?? [0, 0])
        poly(side, wood ? "#1c170fb0" : "#231f1640")
        map(edge, C, D, Cb)
      }
      poly([C, D, Db, Cb], wood ? "#140f0bbd" : thickness < 0.04 ? "#5b4d3c" : null)
      if (wood) {
        for (const f of [0.19, 0.76]) {
          const a1 = v(-X, Y, -thickness * f)
          const a2 = v(X, Y, -thickness * f)
          ctx.beginPath()
          ctx.moveTo(a1[0], a1[1])
          ctx.lineTo(a2[0], a2[1])
          ctx.strokeStyle = "#f2e3c4"
          ctx.lineWidth = 0.006
          ctx.stroke()
        }
      }
      map(tex, A, B, C)
      poly([A, B, D, C], null)
      return (x: number, b: number) => v(x, b)
    }
    board(0.29, -0.38, 0.126, top, true)
    board(0.29, 0.16, 0.54, leaves[0] ?? top)
    for (let i = 1; i <= 3; i++) {
      board(0.29 - open * 0.39 * i, 0.16 + i * open * 0.29, 0.021, leaves[i] ?? top, false, i * 0.028, i * 0.024 * open)
    }
    const cap = board(yTop, zTop, 0.113, top, true, open * 0.18, -0.024 * open)
    for (const x of [-leafRatio * 0.44125, leafRatio * 0.44125]) {
      const [ax, ay] = cap(x, 0)
      const path = new Path2D()
      path.moveTo(ax, ay)
      path.bezierCurveTo(ax + 0.024, ay - 0.21, ax + 0.13, ay + 0.2, ...cap(x, 0.53))
      const [bx, by] = p(x, 0.81, -0.46)
      path.bezierCurveTo(ax + 0.28, ay + 0.8, bx + 0.1, by - 0.46, bx, by)
      path.quadraticCurveTo(bx - 0.027, by + 0.063, bx - 0.12, by + 0.036)
      cord(path, 0.051)
      const knot = new Path2D()
      knot.moveTo(ax - 0.06, ay + 0.02)
      knot.bezierCurveTo(ax + 0.1, ay - 0.12, ax + 0.1, ay + 0.12, ax - 0.03, ay)
      cord(knot, 0.05)
    }
  }
  draw(0)
  return () => {
    ended = true
    cancelAnimationFrame(frame)
    window.removeEventListener("resize", resize)
    window.removeEventListener("scroll", change)
    window.removeEventListener("pointermove", pointer)
    void ended
  }
}
