---
name: Kolofon
description: The explorer's desk — the vault, searchable and walkable, in one offline file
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
  vermilion: "#b3402a"
  stamp-manuscript: "#1b1c1e"
  stamp-text: "#3b5f92"
  stamp-place: "#4a7a5e"
  stamp-name: "#8a6d3b"
  stamp-collection: "#7a4a5e"
  stamp-language: "#35707e"
  stamp-script: "#5d5470"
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
  search-input:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.ink}"
    padding: "7px 10px"
  pathbar-run:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.stock}"
    padding: "7px 14px"
  chip:
    backgroundColor: "{colors.stock}"
    textColor: "{colors.ink}"
    padding: "2px 8px"
  sel-item:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    padding: "7px 8px 7px 10px"
  sel-item-hover:
    backgroundColor: "rgba(255, 255, 255, 0.55)"
    textColor: "{colors.ink}"
  sel-item-hover:
    backgroundColor: "rgba(255, 255, 255, 0.55)"
    textColor: "{colors.ink}"
    padding: "7px 8px 7px 10px"
  card:
    backgroundColor: "{colors.stock}"
    width: "min(540px, 92vw)"
---

# Design System: Kolofon

The surface this system describes is `diorama.html`, built from
`src/diorama/page/` (`index.html`, `style.css`, `main.ts`) by
`src/diorama/build.ts`. Every value below is read from that build.

## Overview

**Creative North Star: "The Explorer's Desk"**

The diorama is a working desk, not a dashboard. The ground is a grey
desk ruled at 28px; everything the visitor touches is card stock
(`#fafaf9`) lying on it. Typed values are set in a typewriter face in
ink. The visitor arrives to a live graph of one manuscript's
neighbourhood and works from there: a search field to jump anywhere, a
lens of chips to narrow what the desk draws, a path bar to find how two
nodes connect, a specimen card that states the evidence for every
relation it shows, and a rail that holds the selection — the desk is
exactly one hop from the selected nodes, and the rail's rows take them
off.

The page carries no framework, no CDN, no network, no icon set. The
visitor's mode is Operate: the vault is not a picture to admire but an
instrument to use — search it, select, filter it, walk it. Buttons are
words — `Close`, `Find path`, `Fit`, `Show 40 more of 135` — not
glyphs. The desk never draws the vault whole: one hop per selected
node at the card's page, and the budgets are words — the layout stands
still above 400 drawn nodes, lines are skipped above 3,000 drawn
relations, labels above 2,000 drawn nodes — the HUD says which.

**Key Characteristics:**

- Card stock on a ruled grey desk; the ruling is a 28px rhythm shared
  by the desk and the graph's paper.
- Stamps name what a thing is: seven muted ink stamps, one per declared
  label, filling the drawn nodes and the lens's swatches. They never
  set text, and never carry status.
- Marks name what happened: pencil-blue `#3b5f92` for what a model
  read, vermilion `#b3402a` for the path and nothing else.
- Three faces with a strict division of labour: Courier Prime sets
  data, Barlow Condensed sets labels and verdict words, Barlow sets
  sentences.
- Square corners everywhere; separation by 1px rules, not radius or
  shadow.
- The right rail is the selection: one row per selected node, click to
  take it off. The desk holds exactly one hop from what remains;
  nothing selected, nothing drawn.
- One continuous motion: the force layout settling, alpha decaying to
  rest; the boot's ring spinner turns until the engine is open. Every
  other state snaps.
- Evidence is text: the sentence with its span marked, and the origin
  stated in words beside the colour.

## Colors

Stamps for identity, marks for events, and a grey ladder that does all
the structural work.

### Stamps — one per declared label
Node fills and lens swatches only. They say what a node *is*, never
what happened to it, and they never set text.

- **Manuscript** `#1b1c1e` — the ink itself; the vault's anchor, since
  every relation runs from a manuscript.
- **Text** `#3b5f92` — the pencil blue, doubling as the Text stamp.
- **Place** `#4a7a5e` — green ink.
- **Name** `#8a6d3b` — ochre ink.
- **Collection** `#7a4a5e` — plum ink.
- **Language** `#35707e` — teal ink.
- **Script** `#5d5470` — violet ink.

A label the model declares but this table lacks takes graphite
`#5b6066`. The stamps come from `LABEL_COLOURS` in `main.ts`; the lens
carries the same value as the chip swatch.

### Marks
- **Pencil blue** (`--pencil`, #3b5f92): what a model read. The dashed
  line of an `inferred` relation (`EDGE_STYLES`), the marked span's
  underline (`.span`), the origin line "read from the prose"
  (`.origin-read`), and the keyboard focus ring (`:focus-visible`).
- **Vermilion** (`--vermilion`, #b3402a): the path, and nothing else.
  The chain's lines at 2.4px, the chain nodes' stroke, the hop count in
  the path result. When a path is on the desk, everything not on it
  dims to 16–25%.
- **Decided** (`--decided`, #6a6255): what a column stated without a
  model read — the solid line of a `decided` relation and the "stated
  by a column" origin line.

### Neutral
- **Ground** (`--ground`, #e7e8e7): the desk under everything.
- **Stock** (`#fafaf9`): card stock — the card, the search results, the
  path result, the selection rail's hover wash, input fields; drawn
  labels' halo; the graph's ruled paper.
- **Ink** (`--ink`, #1b1c1e): typed values, primary text, the
  Manuscript stamp, the Find path button's ground.
- **Graphite** (`--graphite`, #5b6066): secondary text — labels,
  counts, placeholders, chip counts, table headers.
- **Rule** (`--rule`, #c8cac9): borders, the masthead underline, the
  rail's edge, scrollbar thumbs.
- **Rule soft** (`--rule-soft`, #dedfdf): the ruled lines (1px every
  28px) and row separators.
- **Relation grey** (`#b9bcbb`): the solid line of a `native` relation,
  plain 1px.
- **Span highlight** (`#dbe4f2`): the marked span's background inside
  its sentence.

### Named Rules
**The Stamp Rule.** A stamp says what a thing is; a mark says what
happened. Stamps never set text or carry status; vermilion never
appears off the path; pencil never appears on a column-stated relation.

**The Words-Beside-the-Colour Rule.** No meaning by colour alone.
Origin lines say "read from the prose" or "stated by a column"; the
lens prints each chip's name; the path spells every hop.

## Typography

**Label and heading face:** Barlow Condensed (fallback Barlow)
**Body face:** Barlow (fallback Helvetica Neue)
**Data face:** Courier Prime (fallback Courier New)

**Character:** a typewriter for the store's values, a condensed
grotesque for labels, verdict words and buttons, a plain grotesque for
sentences. All three self-hosted: @fontsource woff2, base64 inside the
file, pinned by the lockfile (`src/diorama/build.ts`); the CSS
fallbacks exist for first paint only.

### Hierarchy
- **Masthead** (Condensed 700, 1.55rem, 0.02em): the one h1,
  `.masthead-name`, on the masthead line with the store's digest
  (Courier Prime 0.8rem graphite).
- **Boot line** (Condensed 600, 1.6rem): the opening sentence while the
  engine starts.
- **Card name** (Condensed 600, 1.15rem); **rel-group-type** (Condensed
  600, 0.82rem) — a group's type is printed as its head; the count sits
  beside it in Courier Prime.
- **Uppercase labels** (Condensed 600, 0.68–0.82rem, 0.03–0.06em
  letter-spacing): `.pathbar-label`, `.filter-caption`, `.rail-title`,
  `.rel-origin`, `.sel-kind`, `.card-fields dt`, `.pathbar-run`,
  `.card-close`, `.rel-more`.
- **Body** (Barlow 400, 15px, 1.55): card notes 0.86rem at 58ch; the
  boot note at the measure.
- **Typed fields** (Courier Prime): 0.68–0.72rem (result kinds, chips,
  counts, chip counts, the HUD line), 0.76rem (relation names, path
  hops, card kind, origin lines, the rail's empty state), 0.78rem
  (masthead line, card values, search input), 0.82rem
  (the tools row). Canvas node labels: 11px.
- **Tables and counts** use `font-variant-numeric: tabular-nums`
  wherever numbers align.

### Named Rules
**The Typed Data Rule.** Courier Prime never sets prose; Barlow
Condensed never sets data. Barlow sets sentences.

## Layout

- **The desk** (`.desk`): a grid — `masthead` full width, then
  `explorer` and `rail`. Columns `minmax(0, 1fr) 268px`; padding 22px
  26px 26px; column gap 28px. The rail is the 268px column:
  `border-left` 1px rule, `padding-left` 18px, its own scroll.
- **The explorer** (`.explorer`): three rows — the tools row, the lens
  row, the graph filling the rest.
- **The tools row** (`.tools`): the search field (flex 1 0 320px) and
  the path bar (two 180px search ends, an arrow, the Find path button),
  wrapping when the desk is narrow.
- **The lens** (`.filters`): groups of chips — Labels, Relations,
  Origins, Datasets — separated by 1px rules, wrapping, capped at
  6.2em with its own scroll. A chip carries its swatch (or its line
  sample for an origin), its name, and its live drawn count; the store
  total rides the tooltip. `aria-pressed="false"` strikes the chip
  through and dims it to 0.4.
- **The graph** (`.canvas-wrap`): the rest of the column; 1px rule
  border; stock with the desk's 28px ruling repeated over it. The HUD
  (`.hud`) sits bottom-right: zoom in, zoom out, Fit, and one typed
  status line ("N nodes · M relations on the desk").
- **The ruled ground** (`body::before`): fixed, full-viewport
  `repeating-linear-gradient` to bottom — transparent 0–27px, rule-soft
  27–28px — at opacity 0.45. The graph wrap repeats the same gradient
  over stock.
- **The boot** (`.boot`): max-width `--measure`, margin 18vh auto 0,
  padding 0 24px. A ring spinner (18px, rule ground, ink top arc,
  0.9s rotation) sits above the boot line; the boot hides when the
  engine is open, and the spinner hides with an error.
- **The selection rail** (`.rail`): the desk's 268px right column,
  `border-left` 1px rule, its own scroll. A caption ("Selected"), the
  list of selected nodes, and a typed empty state. The desk holds
  exactly one hop from the selection: each selected node plus the far
  end of every visible relation that touches it; taking a node off
  recomputes the desk. Nothing selected: an empty desk, and the empty
  state says what to do.
- **The specimen card** (`.card`): fixed, left 26px, bottom 26px, width
  `min(540px, 92vw)`, max-height 64vh, its own scroll.
- **The path result** (`.path-result`): absolute strip, top 10px left
  10px of the graph, max-width `min(620px, 100% − 20px)`, max-height
  46%, its own scroll, with the word `Clear` at its top right.
- **The search results** (`.search-results`): absolute under their
  field, max-height 46vh, their own scroll.
- **Measures**: `--measure` 68ch for the boot note; 58ch card note;
  30ch rail empty state.
- **Responsive** (`max-width: 900px`): the desk becomes one column —
  masthead, explorer (min 420px graph), rail; the path bar wraps; the
  rail trades its left border for a top one and the selection rows
  wrap as chips.

### Named Rules
**The One Field per Line Rule.** On the canvas, a label that would
clash with a placed label is skipped, never overlapped; a label too
near the edge is pulled back inside, never clipped; a selected node's
label always draws. In the card, fields are one ruled row each — 116px
label column, value column — and nothing sits over another field.

**The Budget in Words Rule.** The desk's budgets are stated, never
silent: the force layout stands still above 400 drawn nodes, lines are
skipped above 3,000 drawn relations, labels above 2,000 drawn nodes —
and the HUD line says which budget is speaking, in words.

## Elevation & Depth

Flat by default. Depth is a sheet of card stock on a grey desk: tonal
layering (stock on ground) and 1px rules do the work. Shadows are
single-side ambient, and only under overlays: the card-lift shadow
shared by the specimen card, the search results and the path result
(lifted at the bottom edge).

Scrollbars take the desk's colours on all four scrollable surfaces
(`.rail`, `.search-results`, `.path-result`, `.card`):
thin, transparent track, rule thumb, graphite thumb on hover.

### Named Rules
**The Card-on-the-Desk Rule.** No shadow outside the overlays. A
surface that needs lift is a new overlay; surfaces on the desk get
rules, not shadows.

## Shapes

No radius. There is no `border-radius` declaration in the stylesheet
except the drawn marks: the spinner ring, the chip swatches and the
selection rail's swatch are circles because the canvas's grammar is
circles. Every corner is square. Separation is the 1px rule (`--rule`),
the softer row line (`--rule-soft`), and one emphasis edge: a selected
row in the rail carries a 2px rule left edge; a deselected state is a
removed row. The drawn grammar is circles and lines — nodes filled with
their stamp and stroked stock, selected nodes ringed in ink, path nodes
stroked vermilion — pasted labels on ruled paper.

## Components

### The selection rail (`.rail`, `.rail-title`, `.sel-item`, `.sel-swatch`, `.sel-name`, `.sel-kind`, `.rail-empty`)
The right column is the work's state, not the build's account. Caption
"Selected" in Condensed 0.82rem uppercase graphite; then one full-width
row per selected node — a 9px stamp swatch, the name in Courier Prime
0.78rem, the label in Condensed 0.68rem uppercase graphite — transparent
with a 2px rule left edge, hovered over a 55% white wash with a rule
border. The whole row is the removal control: `aria-label` "Remove
label name from the selection", click takes the node off and the desk
recomputes. Nothing selected: a typed empty state in Courier Prime
0.76rem graphite at 30ch, telling the visitor what to do.

### The search (`.search`, `.search-input`, `.search-results`, `.search-result`)
Courier Prime 0.78rem in a stock field, 1px rule border, graphite
placeholder. Results open under the field as a stock list with the
card-lift shadow; each result is a full-width row — kind in Condensed
0.68rem uppercase graphite, name in Courier Prime, relation count in
graphite tabular-nums — ruled below in rule-soft, hovered or
arrow-selected over `#eceff3`, roles `listbox`/`option`,
`aria-activedescendant` on the field. Typeahead debounces 220ms and
asks the engine `lower(n.name) CONTAINS lower($q)`; an empty answer
prints "Nothing in the vault matches …".

### The path bar (`.pathbar`, `.path-end`, `.pathbar-run`)
Label "Path" in Condensed 0.82rem uppercase graphite; two search ends
of 180px; a Courier Prime arrow between them; the run button in ink
ground with stock text, disabled — dimmed to 0.45 — until both ends
carry a picked node.

### The path result (`.path-result`, `.path-chain`, `.path-hops`, `.path-clear`)
The answer as a strip on the graph's paper. The chain in Courier Prime
0.8rem, node names divided by vermilion arrows, the hop count after
them in vermilion; then one ruled row per hop — `TYPE · from → to` in
`.q-body` type, and the hop's evidence: the sentence with its span
marked, or the field-in-table line. `Clear` sits top right. No path
within six hops prints "No path within 6 hops between … and …", and a
picked pair that is one node prints "Pick two different nodes."

### The lens (`.filters`, `.filter-group`, `.filter-caption`, `.chip`)
Chip groups on one wrapping row, groups separated by a 1px rule. A chip
is Courier Prime 0.72rem on stock with a 1px rule border: its swatch (a
9px round for a label) or its line sample (a 16px line for an origin —
solid grey, dashed pencil, solid decided), its name, and its live drawn
count in graphite tabular-nums; the tooltip carries "N on the desk of M
in the store". Toggling strikes the name through at 0.4 opacity and
redraws the desk.

### The graph (`.canvas-wrap`, `#graph-canvas`, `.graph-nodes`, `.graph-node`, `.hud`)
The desk's working surface. The pool holds the whole vault from boot —
the same rows the payload hands the engine — and every node carries a
deterministic home position; the force layout arranges a selection's
one hop, and its nodes go home when they leave the desk. The desk
draws the card's slice: one hop per selected node, 40 relations per
type, paged. Nodes by stamp at
`5 + min(12, √degree × 1.5)`px, stock stroke, selected nodes ringed
ink, path nodes stroked vermilion; lines one per pair and type, styled
by origin (solid grey native, dashed pencil inferred, solid decided
decided), vermilion 2.4px when on the path, the rest at 16% while a
path shows. Above 5,000 drawn nodes the unselected read as 3px squares
of their stamp. Lines skip above 3,000 drawn relations; labels skip
above 2,000 drawn nodes — the HUD says which. Labels: Courier Prime
11px ink over a 3px stock halo, truncated at 26 characters, placed
under the One Field per Line Rule; below 0.5 zoom only the selected,
the path's and degree ≥ 24 nodes label. Every drawn node gets a
transparent button control at its coordinates (`.graph-node`, 18×18)
up to a 400-control budget, highest degree first, the selection
always — carrying `aria-label` "label: name[, selected]"; a click
selects the node, a keyboard focus opens its card. The HUD: three
28×26 buttons and the typed status line.

### The specimen card (`.card`, `.card-name`, `.card-kind`, `.card-body`)
The fixed bottom-left overlay. Name: Condensed 1.15rem 600, right
margin 88px so it clears the Close word. Kind line: Courier Prime 0.76rem
graphite — "label · N relations". The body holds the node's own fields,
then one `.rel-group` per relation type: a ruled head with the type in
uppercase Condensed and "N of M" (or "N on the desk" when this node was
never selected) in Courier Prime graphite; then one folded row per
relation. A neighbour's card carries the hint: "This node is on the
desk as a neighbour. Click it to select it and grow its one hop."

### The relation row (`.rel`, `.rel-dir`, `.rel-other-name`, `.rel-origin`, `.rel-body`, `.rel-more`)
A native `<details>` per relation. The summary: a direction glyph
(→ out of, ← into the card's node), the other end's name in Courier
Prime truncated at 60, and the origin as an uppercase Condensed word —
graphite native, pencil inferred, decided decided. The body: the
relation's fields, the sentence with its span marked, the origin line
in words, and a `Walk to …` button that selects the other end. A group
shows its first 40 relations; when more exist, a dashed `Show N more
of M` button pages the next forty from the pool.

### Evidence marks (`.span`, `.origin-read`, `.origin-decided`)
`.span` is the verbatim span: background `#dbe4f2`, 1px pencil bottom
border. A span's offsets index the catalogue state the read saw, and
its text is the read's value, so the page marks the value inside the
sentence it sits in. `.origin-read` (pencil) prints "read from the
prose — the span is marked; confidence N", or, when the read located
no span (`spanSource: "none"`, 402 relations), "read from the prose —
the read located no span; confidence N" over the full field. The page
never claims a mark it did not draw. `.origin-decided` (decided)
prints "stated by a column — field in table".

## Motion

One continuous motion: the force layout. Growth, selection and filter
changes reheat it at alpha 0.8; alpha decays 1.8% per tick toward rest;
the loop stops when it lands. The boot's ring spinner rotates at 0.9s
until the boot hides. Under `prefers-reduced-motion: reduce` the layout
runs to rest in one frame (320 ticks at most, synchronously), the
spinner stands still, and the stylesheet kills all animation and
transition (`* { animation: none !important; transition: none
!important; }`). Everything else on the page snaps; hover states have
no transition.

## Do's and Don'ts

### Do:
- **Do** keep the stamp discipline: stamps for labels only, on node
  fills and chip swatches; pencil for what a model read and the focus
  ring; vermilion for the path only.
- **Do** state every verdict in words beside its colour — origin lines,
  the lens's names, the path's hops, the rail's removals. Never colour
  alone.
- **Do** keep the focus ring: `:focus-visible` outline 2px solid
  `--pencil`, offset 2px — and keep one focusable control per drawn
  node and per selected node in the rail.
- **Do** keep the 28px ruled rhythm on any new ground surface; reuse
  the two-stop repeating gradient.
- **Do** keep `[hidden] { display: none !important; }`: the overlays
  are toggled by the attribute, and a class display rule must not
  outvote it.
- **Do** keep the measures: 68ch boot note, 58ch card note, 30ch rail
  empty state.
- **Do** keep counts in Courier Prime with `tabular-nums`.
- **Do** say it in words when the desk stops: the budget, a refused
  statement, a path that found nothing.

### Don't:
- **Don't** add a framework, a CDN, a network call, or an icon set. The
  file is the whole app; buttons are words, verdicts are words.
- **Don't** add a status colour pair. Pencil means model-read; decided
  means stated-by-a-column; the stamps are identity, not status.
- **Don't** round a corner or add a shadow outside the card, the search
  results and the path result.
- **Don't** draw the vault whole. The desk holds exactly one hop from
  the selection, a 400-node budget, and the HUD says when growth
  stopped.
- **Don't** overlap one canvas label with another; skip the label
  instead, and pull labels back inside the edge rather than clipping
  them.
- **Don't** add transitions. The system snaps; the continuous motions
  are the layout settling and the boot spinner, and they must keep
  honouring `prefers-reduced-motion` in both the JS path and the CSS
  kill-switch.
- **Don't** put a number on the page the engine did not answer. Every
  count is the store's own.
