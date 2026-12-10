---
name: Kolofon
description: The card catalogue — the vault's own account of itself, in one offline file
colors:
  ground: "#e7e8e7"
  stock: "#fafaf9"
  ink: "#1b1c1e"
  graphite: "#5b6066"
  rule: "#c8cac9"
  rule-soft: "#dedfdf"
  pencil: "#3b5f92"
  decided: "#6a6255"
  relation-grey: "#b9bcbb"
  span-highlight: "#dbe4f2"
typography:
  sign:
    fontFamily: "Barlow Condensed, Barlow, sans-serif"
    fontWeight: 600
  hand:
    fontFamily: "Barlow, Helvetica Neue, sans-serif"
    fontSize: "15px"
    lineHeight: 1.55
  field:
    fontFamily: "Courier Prime, Courier New, monospace"
    fontSize: "0.78rem"
spacing:
  measure: "68ch"
  rule-rhythm: "28px"
components:
  rail-tab:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    padding: "7px 8px 7px 10px"
  rail-tab-current:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.ink}"
    padding: "7px 8px 7px 10px"
  ask-input:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.ink}"
    padding: "7px 10px"
  ask-button:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.stock}"
    padding: "7px 14px"
  ask-button-hover:
    backgroundColor: "#34363a"
    textColor: "{colors.stock}"
    padding: "7px 14px"
  drawer:
    backgroundColor: "{colors.stock}"
    width: "min(680px, 92vw)"
  card:
    backgroundColor: "{colors.stock}"
    width: "min(520px, 92vw)"
---

# Design System: Kolofon

The surface this system describes is `diorama.html`, built from
`src/diorama/page/` (`index.html`, `style.css`, `main.ts`) by
`src/diorama/build.ts`. Every value below is read from that build.

## Overview

**Creative North Star: "The Card Catalogue"**

The diorama is a card catalogue, not a dashboard. The ground is a grey
desk ruled at 28px; everything the reader touches is card stock
(`#fafaf9`) lying on it. Typed values are set in a typewriter face in
ink. One colour is spent: pencil-blue marks what a model read. Drawers
are tabs on a right-hand rail; the index tray holds one manuscript's
neighbourhood, drawn live by the engine that built the store.

The page carries no framework, no CDN, no network, no icon set.
Verdicts are words — `holds`, `fails`, `hit`, `miss`, `Close`, `Run` —
not glyphs. It does not render the vault: there is no renderer in the
engine. The tray is the page's own drawing of one query's answer, a hub
and its spokes; the store is never drawn whole.

**Key Characteristics:**

- Card stock on a ruled grey desk; the ruling is a 28px rhythm shared
  by the desk and the tray.
- One accent: pencil-blue `#3b5f92`, spent on what a model read, the
  focus ring, and a failing law's state word.
- Three faces with a strict division of labour: Courier Prime sets
  data, Barlow Condensed sets labels and verdict words, Barlow sets
  sentences.
- Square corners everywhere; separation by 1px rules, not radius or
  shadow.
- One authored motion: the spokes grow from the hub over 900ms; every
  other state snaps.
- Evidence is text: the sentence with its span marked, and the origin
  stated in words beside the colour.

## Colors

One accent, one muted signal tone, and a grey ladder. The greys do all
the structural work; colour appears only as marks on paper.

### Primary
- **Pencil blue** (`--pencil`, #3b5f92): the correction mark. It colours
  the spoke of a relation a model read (`RELATION_INK` in `main.ts`,
  1.3px against 1px), the marked span's underline (`.span`), the origin
  line "read from the prose" (`.origin-read`), the keyboard focus ring
  (`:focus-visible`, 2px, offset 2px), the text selection (`#cfd9ea`, a
  pencil tint), and a law whose state word is "fails"
  (`.law-state` without `data-holds="true"`).

### Tertiary
- **Decided** (`--decided`, #6a6255): a warm brown-grey for what a
  column stated without a model read — the model's declared reason
  (`.q-why`), the origin line "stated by a column"
  (`.origin-decided`), and an anchor that missed
  (`.anchor-mark[data-hit="false"]`). It is not a second accent.

### Neutral
- **Ground** (`--ground`, #e7e8e7): the desk. The `body` background
  under everything.
- **Stock** (`--stock`, #fafaf9): card stock. The drawer, the card, the
  ask answer, input fields; the drawn nodes' fill and the canvas label
  halo (`NODE_FILL`); the tray's ruled paper.
- **Ink** (`--ink`, #1b1c1e): typed values and primary text; the hub's
  fill (`HUB_FILL`); the Run button's ground.
- **Graphite** (`--graphite`, #5b6066): secondary text — labels,
  counts, placeholders, table headers.
- **Rule** (`--rule`, #c8cac9): card borders, the masthead underline,
  the rail's edge, scrollbar thumbs.
- **Rule soft** (`--rule-soft`, #dedfdf): the ruled lines (one 1px line
  every 28px) and row separators.
- **Relation grey** (`#b9bcbb`, canvas constant `RELATION_STROKE`): the
  spoke of a relation stated by a column. Plain 1px.
- **Span highlight** (`#dbe4f2`, literal in `.span`): the marked
  span's background inside its sentence.

Two one-off literals sit outside the tokens: the hover ground of the
Run button (`#34363a`) and the tab hover wash
(`rgba(255, 255, 255, 0.55)`).

### Named Rules
**The One Mark Rule.** Pencil-blue is the only accent. It marks what a
model read, the focus ring, and a failing law's state word. Nothing
decorative carries it.

**The Words-Beside-the-Colour Rule.** No meaning by colour alone. Every
colour signal rides a word: origin lines say "read from the prose" or
"stated by a column"; laws print holds/fails; anchors print hit/miss.

## Typography

**Label and heading face:** Barlow Condensed (fallback Barlow)
**Body face:** Barlow (fallback Helvetica Neue)
**Data face:** Courier Prime (fallback Courier New)

**Character:** a typewriter for the store's values, a condensed
grotesque for the catalogue's labels and verdict words, a plain
grotesque for sentences. All three self-hosted: @fontsource woff2,
base64 inside the file, pinned by the lockfile (`src/diorama/build.ts`);
the CSS fallbacks exist for first paint only.

The surface contract names two faces. The build ships three — Barlow
carries the prose. The build is the record.

### Hierarchy
- **Masthead** (Condensed 700, 1.55rem, 0.02em): the one h1,
  `.masthead-name`, on the masthead line with the store's digest
  (Courier Prime 0.8rem graphite).
- **Boot line** (Condensed 600, 1.6rem): the opening sentence while the
  engine starts.
- **Drawer title** (Condensed 600, 1.25rem); **tray title** and
  **card name** (Condensed 600, 1.15rem); **drawer h3** (Condensed 600,
  1rem) — a stage's count is printed as this h3; the number is the
  content.
- **Tab label** (Condensed 500, 0.95rem, 0.02em).
- **Uppercase labels** (Condensed 600, 0.78–0.82rem, 0.03–0.06em
  letter-spacing): `.ask-label`, `.rail-title`, `.law-state`,
  `.anchor-mark`, `.card-fields dt`, `.ask-button`, `.drawer-close`,
  `.card-close`.
- **Body** (Barlow 400, 15px, 1.55): drawer prose at `--measure`
  (68ch); card note 0.86rem at 58ch; law text at 62ch.
- **Typed fields** (Courier Prime): 0.72rem (rail counts, sample
  tables), 0.76rem (question ids and bodies, card kind, origin lines),
  0.78rem (masthead line, tray sub, law numbers, card values, ask
  input), 0.82rem (the ask row). Canvas node labels: 11px.
- **Tables** use `font-variant-numeric: tabular-nums` wherever numbers
  align.

### Named Rules
**The Typed Data Rule.** Courier Prime never sets prose; Barlow
Condensed never sets data. Barlow sets sentences.

## Layout

- **The desk** (`.desk`): a grid — `masthead` full width, then `tray`
  and `rail`. Columns `minmax(0, 1fr) 268px`; padding 22px 26px 26px;
  column gap 28px. The rail is the 268px column: `border-left` 1px
  rule, `padding-left` 18px, its own scroll.
- **The ruled ground** (`body::before`): fixed, full-viewport
  `repeating-linear-gradient` to bottom — transparent 0–27px, rule-soft
  27–28px — at opacity 0.45. The tray wrap repeats the same gradient
  over stock, so the graph sits on the catalogue's paper.
- **The boot** (`.boot`): max-width `--measure`, margin 18vh auto 0,
  padding 0 24px. Hidden when the engine is open.
- **The drawer** (`.drawer`): fixed right, full height, width
  `min(680px, 92vw)`; head 18px 22px 12px over a rule; body 16px 22px
  28px, its own scroll.
- **The specimen card** (`.card`): fixed, left 26px, bottom 26px, width
  `min(520px, 92vw)`, max-height 62vh, its own scroll.
- **The ask answer** (`.ask-answer`): max-height 30vh, scroll.
- **Measures**: `--measure` 68ch for drawer paragraphs and the boot;
  62ch law text; 58ch card note.
- **Responsive** (`max-width: 900px`): the desk becomes one column —
  masthead, tray, rail; the tray keeps `minmax(320px, 1fr)`; the rail
  trades its left border for a top one and the tabs wrap as a row,
  their left edge dropping from 2px to 1px.

The contract left the ask row's place open; the build keeps it on the
first screen, under the tray (`.tray-foot`).

### Named Rules
**The One Field per Line Rule.** On the canvas, a label that would
clash with a placed label is skipped, never overlapped; a label too
near the edge is pulled back inside, never clipped; the hub's label
always draws. In the card, fields are one ruled row each — 116px label
column, value column — and nothing sits over another field.

## Elevation & Depth

Flat by default. Depth is a sheet of card stock on a grey desk: tonal
layering (stock on ground) and 1px rules do the work. Exactly two
shadows exist, both single-side ambient, both under overlays:

- **Drawer lift** (`box-shadow: -18px 0 40px -30px rgba(27, 28, 30, 0.55)`):
  the open drawer, light falling from its left edge.
- **Card lift** (`box-shadow: 0 18px 40px -30px rgba(27, 28, 30, 0.6)`):
  the specimen card, lifted at the bottom edge.

Scrollbars take the desk's colours on all four scrollable surfaces
(`.rail`, `.drawer-body`, `.ask-answer`, `.card`): thin, transparent
track, rule thumb, graphite thumb on hover.

### Named Rules
**The Card-on-the-Desk Rule.** No shadow outside the drawer and the
card. A surface that needs lift is a new overlay; surfaces on the desk
get rules, not shadows.

## Shapes

No radius. There is no `border-radius` declaration in the stylesheet;
every corner is square. Separation is the 1px rule (`--rule`), the
softer row line (`--rule-soft`), and one emphasis edge: the open
drawer's tab carries a 2px ink left edge; closed tabs carry 2px rule.
The drawn grammar is circles — spokes end in 5px nodes filled stock
with ink stroke, the hub is 9px filled ink — pasted labels on ruled
paper.

## Components

### Drawer tabs (`.rail-tab`, `.rail-count`)
Full-width buttons in `.rail-list`; label Condensed 0.95rem 500, count
Courier Prime 0.72rem graphite, tabular-nums. Rest: transparent, 1px
transparent border, 2px rule left edge. Hover: a 55% white wash,
instant. Open (`[aria-current="true"]`): stock background, 1px rule
border all round, ink left edge. The attribute is the state carrier;
closing the drawer clears it.

### The ask row (`.ask`, `.ask-label`, `.ask-input`, `.ask-button`)
Baseline-aligned row, gap 10px. Label: uppercase Condensed 0.82rem 600,
0.04em, graphite. Input: Courier Prime 0.82rem, stock ground, 1px rule
border, padding 7px 10px, graphite placeholder. Button "Run": ink
ground, stock text, 1px ink border, padding 7px 14px; hover `#34363a`.

### The answer (`.ask-answer`) and sample tables (`.q-sample`)
Stock panels with a 1px rule border. The answer is Courier Prime
0.78rem, `pre-wrap`, max-height 30vh; samples are 0.72rem tables in a
1px rule-soft frame. Tables collapse; heads are 600 graphite; cells pad
3px 10px 3px 0 over rule-soft bottom borders; numbers are
tabular-nums. The ask answer caps at 50 rows and says so:
"N rows — the first 50 are shown."

### The drawer (`.drawer`, `.drawer-head`, `.drawer-title`, `.drawer-close`, `.drawer-body`)
The fixed right overlay; geometry under Layout. Title Condensed 1.25rem
600. Close is the word "Close": uppercase 0.8rem, transparent ground,
1px rule border, graphite; hover turns text and border ink. Body holds
h3 section heads (Condensed 1rem 600) and paragraphs at the measure.

### The specimen card (`.card`, `.card-name`, `.card-kind`, `.card-fields`, `.card-note`, `.card-close`)
The fixed bottom-left overlay. Name: Condensed 1.15rem 600, right
margin 88px so it clears the Close word. Kind line: Courier Prime
0.76rem graphite — "label — RELTYPE". Fields: a `dl` grid, 116px label
column and value column; `dt` uppercase Condensed 0.78rem graphite,
`dd` Courier Prime 0.78rem; each row underlined rule-soft, the grid's
top edge rule. The note carries the sentence with its span marked, then
the origin line. Empty states print in words: the hub prints "The hub
of the vault: every relation in the store runs from a manuscript."; a
column-stated relation prints "A relation the catalogue states by a
column; there is no sentence behind it."

### Evidence marks (`.span`, `.origin-read`, `.origin-decided`)
`.span` is the verbatim span: background `#dbe4f2`, 1px pencil bottom
border. `.origin-read` (pencil) prints "read from the prose — the span
is marked; confidence N". `.origin-decided` (decided) prints "stated by
a column — field in table".

### Law rows (`.law`, `.law-n`, `.law-text`, `.law-state`)
A grid — 26px number, text, state word — gap 10px, 7px vertical
padding, rule-soft under each row. Number: Courier Prime 0.78rem
graphite. Text: Barlow at 62ch. State: uppercase Condensed 0.78rem 600;
"holds" is graphite (`data-holds="true"`), "fails" is pencil.

### Question rows (`.q`, `.q-id`, `.q-question`, `.q-body`, `.q-why`)
9px vertical padding over a rule-soft line. Head: id in Courier Prime
0.76rem graphite, question in Barlow 500. Body: Courier Prime 0.76rem
graphite, `pre-wrap` — "N rows — statement". The declared reason
(`.q-why`) is Courier Prime 0.76rem in decided. Each answer may carry a
`.q-sample` table.

### Story anchors (`.anchor-mark`)
The verdict words "hit" and "miss", uppercase Condensed 0.78rem 600:
hit graphite (`data-hit="true"`), miss decided (`data-hit="false"`),
evidence lines riding `.q-body`.

### The index tray (`.tray-canvas-wrap`, `.tray-nodes`, `.tray-node`)
The graph's whole grammar. Ground: stock with the desk's 28px ruling,
1px rule border. The page asks the engine one statement — the focus
manuscript's out-edges, with `type(r)` and `r.origin` as explicit
columns — and draws the answer: hub at centre, spokes on a ring (radius
0.44, y squashed to 0.72, ring depth alternating by three). Canvas
constants: `NODE_FILL` #fafaf9, `NODE_STROKE` #1b1c1e, `HUB_FILL`
#1b1c1e, `RELATION_STROKE` #b9bcbb at 1px, `RELATION_INK` #3b5f92 at
1.3px when `origin === "inferred"`. Labels: Courier Prime 11px ink over
a 3px stock halo, truncated at 26 characters (24 + "…"), placed under
the One Field per Line Rule. Every drawn node gets a transparent button
control at its coordinates — `.tray-node` 18×18, `.tray-node.hub` 24×24
— carrying `aria-label` "name — RELTYPE" (hub: "label name"); a click
or a keyboard focus opens the same card.

**Motion.** One authored moment: the spokes grow hub→node over 900ms
with ease-out (`1 − (1−t)³`), nodes and labels fading in on the same
ease; `body[data-ready="true"]` when it lands. Under
`prefers-reduced-motion: reduce` the JS duration is 0 and the
stylesheet kills all animation and transition
(`* { animation: none !important; transition: none !important; }`).
Nothing else on the page transitions; hover states snap.

## Do's and Don'ts

### Do:
- **Do** keep the one-accent discipline: pencil #3b5f92 only for what a
  model read, the focus ring, and a failing law's state word.
- **Do** state every verdict in words beside its colour — origin lines,
  holds/fails, hit/miss. Never colour alone.
- **Do** keep the focus ring: `:focus-visible` outline 2px solid
  `--pencil`, offset 2px — and keep one focusable control per drawn
  node.
- **Do** keep the 28px ruled rhythm on any new ground surface; reuse
  the two-stop repeating gradient.
- **Do** keep `[hidden] { display: none !important; }`: the drawer and
  card are toggled by the attribute, and a class display rule must not
  outvote it.
- **Do** keep the measures: 68ch drawer prose, 62ch law text, 58ch card
  note.
- **Do** keep counts in Courier Prime with `tabular-nums`.

### Don't:
- **Don't** add a framework, a CDN, a network call, or an icon set. The
  file is the whole app; buttons are words ("Close", "Run"), verdicts
  are words.
- **Don't** add a second accent. Graphite means holds/hit; pencil means
  model-read/fails; decided means stated-by-a-column/miss. No red/green
  status pair.
- **Don't** round a corner or add a shadow outside the drawer and the
  card.
- **Don't** render the vault. There is no renderer in the engine; the
  tray draws one query's answer — a hub and its spokes.
- **Don't** overlap one canvas label with another; skip the label
  instead, and pull labels back inside the edge rather than clipping
  them.
- **Don't** add transitions. The system snaps; the only timed motion is
  the tray draw, and it must keep honouring `prefers-reduced-motion` in
  both the JS duration and the CSS kill-switch.
- **Don't** put a number on the page the engine did not answer. Every
  count is the store's own.
