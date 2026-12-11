# The article: the contract

The article is `article/`: one list of chapters, one stage for the whole
story, the words on the left and the evidence on the right. A chapter
stands on its own: there is no act and no group above it. Every number,
row and quotation on the page is read from `article/data/article.json`,
which the bake writes from the store and the article's own questions. The
graph does not tell the story (kolofon/004 D3); this page is the contract,
and when this page and the code disagree, the entry wins.

## The spine

`article/content/index.ts` holds the chapters in order. Insertion is by
place in that list alone: the numbers follow, and nothing is typed.

A chapter is one file in `article/content/chapter/`. Its shape is
`Chapter` in `article/src/types.ts`:

| Field | Holds |
| --- | --- |
| `title` | The chapter's name, as the index and the masthead print it. |
| `kicker` | Where and when, printed under the number. |
| `prose` | A few short paragraphs, as JSX. They set the reader up for the widget; a `<Ref to="…">` opens that evidence. |
| `evidence` | `<Evidence>` elements, in tab order, five at most. The first is open. |

A chapter is one screen on the stage: its name, its primer and its
panel share the viewport, and the evidence steps past the primer as the
reader scrolls. A step that cannot fit the stage is a drafting defect,
and the gate fails it. A panel taller than the stage scrolls, and the
scrollbar says so.

The story is one stage. `.reader` pins for the whole list, and every
evidence is a step inside it; native scroll chooses the step. A tab, a
citation, the left rail and the chapter index all jump to a step. The
primer is one element for its chapter, so a step within the chapter
re-enters nothing; only the underline moves. Under reduced motion the
stage unpins and the steps are laid out in order, so the page reads
continuously.

The words are a primer, not the chapter. They say just enough to give
context for what is on the widget, in a storyteller's voice, and the
caveats live in the evidence, in its notes. The type of the primer is
set small on purpose: the widget is the chapter.

## Evidence

An evidence is a tab and nothing more:

- `id`, optional: what a `<Ref>` names, and what the address carries.
- `label`, required: the tab's caption, printed after its number.
- `graph`, optional: the questions this evidence's graph view shows, as one
  id or a list of ids. Each must be a question the bake ran. An evidence
  without it carries no graph view.
- its children: any components, in any order.

There is no slot list and no kind. A shared part is written once in
`article/src/parts/` and used by name — `Graph`, `Pie`, `Cypher`, `Quote`,
`Quoted`, `Note`, `Source`, `Links`, `Rows`, `Metric`, `Bars`, `Pair`,
`Timeline`, `Field`, `Cite`, `Ref`. A part that only one chapter needs is
a component in that chapter's own file.

Every part that reads baked data names what it reads: a `query` prop
names a question, a `record` prop a shelfmark, a `name` prop a field.
The lint holds each name to the bake.

## The graph view

An evidence that names its questions carries a **Graph view** button in
the panel bar: a string names one, a list names several. The button
opens a sheet, and each question in it draws the rows the query
returned: the question at the left, one branch for each row's identity,
and the row's other fields beneath the branch. Choosing a branch turns
its line vermilion. The Cypher statement sits under the fan, open,
because the statement is part of the evidence. An empty answer prints
the reason the question file carries, not a blank. The sheet is a fan
of rows, not a map of the store: the Explorer keeps the graph. A step
whose evidence names no question carries no button.

## The numbers

Numbers are never typed. A chapter is numbered by its place in the list;
an evidence by its place in document order across the whole article, so
the first chapter's tabs are E1, E2, … and the next chapter continues.
A `<Ref>` prints its evidence's number, read from the store.

A count in a `Note` comes from the bake, as an expression. A digit the
records themselves carry — a shelfmark, a year a record holds — is a
name, and the lint lets it pass.

## The references

A `<Ref to="…">` inside the words opens the evidence it names, in this
chapter or in another one; a crossing reference is listed by the lint,
not refused. An evidence nobody refers to is still reached by its tab and
by its address. The address of a chapter is its number and its title as a
slug; an evidence's is `#e=<id>`.

## The questions

The article carries its own questions: one file a question in
`article/queries/`, with a header of `id`, `question`, and `empty` when
the answer can be empty.

    // id: shelf
    // question: How many records carry the purchase?
    MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(n:Name)
    …

The bake (`kolofon article build`) plans each statement against the
declared model, runs it read-only through the one service, and refuses a
question the model or the engine does not recognise, a duplicate id, and
an empty answer with no reason.

## The bake

`article/data/article.json` is the page's only source of numbers. It
carries, per question: the question in plain words, the statement as it
ran, the columns and the rows, and the reason when the answer is empty;
beside them, the catalogue's own words on the records the article
quotes, the shelf, the custody count, the five datasets' licences, the
plate's catalogue row, Wikidata's labels for its identifiers, the
columns the hand-off emptied before the tables were published, and the
store's digest.

The bake reads a snapshot of the store it copied for itself, and refuses
a digest that is not the one `data/store-manifest.json` records (D3).

## The local server

`pnpm --filter article dev` serves the page live on port 4319, and
`mise run dev` is the same thing. The dev server reads the committed
`article/data/article.json`, so it needs no bake and no store; a change
to a question needs a bake before the page shows it.

The build's derived state stays out of `node_modules/`, which pnpm owns
and may empty under it: the lint's bundles and the bake's snapshot live
in `article/.cache/`, which the repository ignores. A clean clone and
`pnpm install --frozen-lockfile` is enough to build the page from
nothing.

## The text edition

`read.html` is built from the same chapter files, by the same bundle, at
build time: the prose with its references as links, and one line an
evidence with the questions that fed it. It is the page a reader without
JavaScript gets.

## The lints of the build

`article/scripts/lint-article.mjs` runs before the vite build, and the
build fails on any of these:

- a `<Ref>` naming no evidence; one id on two tabs; an `<Evidence>` in
  the words; a sixth tab in a chapter;
- a part naming a question the bake did not run, a record the bake does
  not hold, or a field that record does not carry;
- a graph view naming a question the bake did not run, or naming one
  twice;
- a quotation the record does not carry, code point for code point — a
  quotation may stop where a clause stops, it may not carry a word the
  record does not;
- a count typed into a `Note`;
- an empty answer that carries no reason;
- a question file and the bake disagreeing, a baked question with no
  file, or a file with no answer;
- no digest in the baked data.

The rules are pure functions in `article/src/rules.ts`, and each has a
test that proves it fails on a defect.

`article/scripts/gate.mjs` runs after the build, on the installed Edge,
headless: every chapter on one stage at four widths, every step reached
with its words and panel inside the stage, every tab opened and measured,
every reference clicked and found to open the evidence it names, the
chapter index and the rail holding every chapter, the motion switch
stilling and returning the page, every opt-in graph view opening its
questions with their branches and statements and fitting a phone, and
`read.html` holding every chapter and every evidence line. Its counts
are read from the page; none is typed.

## The rules of publication

1. **The page builds only from the public tables and the store, never
   from a withheld list** (kolofon/001 D6).
2. **The records of Cigugur are listed for the review that publication
   needs** (kolofon/000 D12). The page prints counts where a name would
   be.
3. **DREAMSEA is non-commercial, with credit, and its images are never
   shown.** The footer names the five datasets and their licences, as the
   bake's attribution carries them.
4. **A string the page prints that comes from the store is compared with
   the store by code points.** The quotations are held by the lint; the
   baked rows are the store's own.
5. **Nothing secret.** No key, no token, no closed-source material; the
   page is built offline and opens without a network.

## What the page is not

The plate and the sound are the designer's. The plate is the designer's
carving over the bake's own row, and its lettering is a display sample in
Noto Sans Balinese, never a transcription; the licences sit beside the
assets. The sound is the designer's xylophone recording (adamfk, CC0),
looped at its measured seam and silent until the reader asks for it. The
staged scroll of the design sheet is built: one sticky stage, a step for
every evidence, and a reduced-motion preference that lays the steps out in
order. Mobile is gated at 390 pixels, and the text edition is still every
reader's fallback.
