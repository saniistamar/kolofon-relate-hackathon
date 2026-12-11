# The design record

What the designer set, what this rebuild decided about it, and what
the record says about taste. The article's page is
`article/`; the explorer's is `explorer/`. The system's tokens live in
the stylesheets; this file records the decisions, and when it and a
stylesheet disagree, the stylesheet is the newer word.

## The concept the designer set

The artifact `.agents/work/kolofon-react/Kolofon/` carried one
direction, chosen of seven:

> "The seventh direction, a threaded natural-history plate, follows
> the pinned references. A catalogue specimen and its binding thread
> become the reading interface."

And it set the first viewport and the surface:

> "Centered title and short deck on warm stock. A black-ink carved
> lontar floats below them. The binding extends into the margins in
> red. A small wordmark and chapter index leave the plate clear."

> "Self-hosted Instrument Serif for the title with italic emphasis,
> Newsreader for continuous reading and Geist for navigation and
> database fields. Ink on ivory with vermilion references. Show the
> 3D object opening on scroll, the red line drawing from the active
> passage, and the paired notes changing destination. Support
> optional still motion."

The specimen is the book of the story — Add MS 12277, the law book on
palm leaf — mounted like a plate in a natural-history folio: the
object drawn, the references marked, the evidence pinned beside the
passage that cites it.

## What the rebuild absorbed, and what it refused

Absorbed: the concept, the intent and the style (kolofon/004 D4).
The plate, the evidence panel, the ink on ivory, the vermilion
references, the three families, the still mode — all of it
stands in the built page. The red thread is gone: the page marks
the citation whose evidence is open, and draws no line to the panel.

Refused, on the user's ruling (R3): the designer's prose, which is
provisional by definition. What the first rebuild refused on licence
grounds is now carried (kolofon/010): the artifact ships the Noto Sans
Balinese face under the SIL Open Font License, and its carving is the
designer's reconstruction. The plate draws the bake's own row over that
carving, and its lettering is a display sample, never a transcription;
the footer credits both and the licence file sits beside the assets.

The page is React 19.3.1 (kolofon/005 D1); GSAP 3.15.1 runs the cover's
entrance and its scroll. The stage is built: one sticky reading stage,
a step for every evidence, and still mode that unpins it and reads in
order.

## The decisions of this rebuild

- **The page is React 19.3.1.** Vite builds it from the tsconfig's
  jsx transform (kolofon/005 D1); GSAP runs the cover's entrance and its
  scroll; nothing else frames it. No CDN, no network at runtime; the
  build runs offline.
- **The stage.** The story is one sticky stage, and a step for every
  evidence. The chapter's words stand on the left and the panel on the
  right; native scroll turns the step, the chapter title fans out at a
  boundary and settles at the next, and the rail, the step controls,
  the tabs and the chapter index all jump. The primer is one element
  for the chapter, so moving evidence within a chapter re-enters no
  words: only the underline moves. The panel scrolls when its evidence
  is taller than the stage. Still mode unpins the stage and lays every
  step out in order.
- **The graph view is a sheet of rows.** An evidence that names its
  questions carries a Graph view in the panel bar. The sheet draws each
  question as a fan to the rows it returned, with the statement open
  beneath and the empty answer's reason where there are no rows. The
  Explorer keeps the map of the store; the sheet is the query's own
  answer.
- **The cover.** The title parts as the reader leaves it, the
  conjunction drifting out letter by letter, and the plate opens and
  turns with the scroll. The plate is the canvas lontar behind the
  words; its cover is the designer's carving, its lettering a display
  sample in Noto Sans Balinese. The red thread that once ran from the
  active passage to its panel is gone; a citation is a number in the
  words, and the one whose evidence is open is underlined.
- **Ink on ivory, and the vermilion.** Four tokens carry the page:
  paper `#f5efe3`, ink `#211e18`, vermilion `#a6321e`, rule
  `#bfb6a5`. Vermilion is the reference and nothing else — the
  citation's number, the metric, the marks that say look here.
  Separation is space and a 1px rule; no shadow, no radius.
- **The fonts, and their licence.** Three families, self-hosted
  through @fontsource, pinned by the lockfile, each under the SIL
  licence with the licence file beside it (step 2.1): Instrument
  Serif for the title, Newsreader for continuous reading, Geist Sans
  for navigation and database fields. The plate's lettering adds Noto
  Sans Balinese, self-hosted from the artifact under the same licence
  and credited in `article/public/assets/font-licenses.txt`. The
  system faces set nothing but fallbacks.
- **The numbers by rule.** A number never renders from the page's
  source; the lint fails the build on a typed number. Where two
  sources gave two numbers, a query settled them and the page prints
  one with its rule (K16). A reading under 0.50 confidence is named
  weak in the note (K06). The lint also holds the page to the store:
  a printed string that the store does not hold, byte for byte,
  fails the build (R21).
- **The plate is drawn from the catalogue row.** The bake carries the
  row's extent — 63 leaves, 35 by 280 mm, four lines to a leaf,
  three holes — and the plate reads its proportions from it, with
  the designer's proportions as the fallback for a row that does not
  carry them, and the page says which it used (R17). The carving is
  the designer's reconstruction; the page carries no photograph of the
  manuscript.
- **Sound is an option, off unless the reader asks for it** (K22),
  and the control follows what actually plays. The recording is the
  designer's xylophone (adamfk, Freesound 83614, CC0), decoded when the
  reader enables it, looped at its measured seam with a two-second
  crossfade and a 1.8 s fade in. Nothing is fetched before the click.
- **The reveal is a scene after the coda** (R1): the questions put to
  the graph, in the order they were asked, and the paths of five of
  them, drawn in the page's own ink and vermilion. No statement on
  the page; the statement stays one click away in each panel.
- **Still motion, twice over.** A reduced-motion preference stills
  the page, and the chapters sheet carries the toggle; the stylesheet
  kill-switch and the script both honour it.
- **The text edition.** `read.html` is the same article as plain
  text, one line per piece of evidence; the page offers it to a
  reader without JavaScript.
- **The page says what its data is.** The masthead prints the store's
  digest, and the statement sheet names each statement's source.
  While the fixture stood, the masthead printed "fixture data, not
  the store" beside the digest and the sheet called every statement a
  placeholder written by hand; the bake has run now, and the numbers
  on the page are the store's counts (R18).

## The explorer, the second surface

The explorer keeps the desk the diorama built (kolofon/003) and
carries it into a Vite project: a cool grey ground ruled at 28px,
card stock, typed fields, square corners, one stamp per declared
label — nine now, Record to Table — on node fills and chip swatches,
never on text. Pencil blue `#3b5f92` for what a model read, decided
`#6a6255` for what a column stated, vermilion `#b3402a` for the path
and nothing else. It runs on the machine's own faces; no font
packages. Its rules are the diorama's: stamps are identity and never
status; no meaning by colour alone — words stand beside every colour;
the budgets are stated in words (the layout stands still above 400
drawn nodes, lines above 3,000 drawn relations, labels above 2,000
drawn nodes); the desk holds one hop from the selection, and nothing
selected is an empty desk that says what to do.

## What the record says about taste

Two lights were given for the night, and they break ties; they never
outrank the laws or the entry's rulings.

**Joe Armstrong** governed the structure, and the explorer shows it.
The store is many small parts that share nothing and speak by narrow
messages: layer by layer, one emitter per dataset, one heuristic per
file. Failure is normal and said in words: a refused statement, a
path that found nothing within six hops, an empty answer with its
reason — the desk says which, and never a silent half-answer. The
system can be looked at while it runs: the digest prints how many
rows it hashed, the masthead must equal the store's counts. Few ideas
that compose — identity is the literal, evidence rides the relation,
nothing merges — and no abstraction that hides what it stands for:
every number on either page is the store's own.

**The Pudding** governed the story, the feel and the naming, and the
article shows it. One question a stranger can hold — where did the
books go — answered by measuring something in front of the reader:
the store's own counts, printed with their rules. The visual is the
argument (the plate, the dots and bars of the panels) and
the scroll is the pacing. The method is shown, not hidden: the
evidence panel pins every claim to its sentence, and the reveal drops
the disguise once and shows the walk. A voice that is witty and sure,
and still says what it does not establish — the coda is an act, not
an apology, and the provisional prose says it is provisional.

Where the entry and the rulings are silent, a question of structure
or failure asks what Armstrong would build; a question of story, feel
or naming asks what The Pudding would publish.

## Where things stand

The page is built and green, and the bake has landed:
`article/data/article.json` carries the store's own digest, and the
statements on the page are the question files' statements. The
contract is `docs/article.md`. The store behind it holds 241,104
nodes and 362,061 relations over 9 labels and 30 relation types.
