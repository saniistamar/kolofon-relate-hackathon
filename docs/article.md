# The article: the contract

The article is `article/`: ten acts in five movements and a coda, then
the reveal as an afterword. Every scene is fed by named queries baked
from the store; the graph does not tell the story (kolofon/004 D3).
This page is the contract: what an act may claim, where its numbers
come from, and what the build refuses. The implementation is the
page's own; when this page and the code disagree, the entry wins.

## The spine

Five movements, ten acts, a coda, an afterword (R1, R12):

| Movement | Acts |
| --- | --- |
| I. One book | 1 — The book |
| II. The gift | 2 — The gift |
| III. One man, one court | 3 — The same man under other names; 4 — The two notes; 5 — The court at Sumenep |
| IV. One shelf | 6 — The second book travels; 7 — One shelf in London |
| V. The wide world | 8 — The hands keep writing; 9 — The world in one graph |
| Coda. What the graph cannot say | 10 — The name we do not know |
| Afterword | The reveal |

The wiring is `analysis/acts.yaml`: per act, the named queries it
owns, in order. `mise run outline` checks the acts against the book
and the store and writes `docs/outline-check.md`.

## The named queries

The book holds forty named queries (`queries/Q01-*.cypher` to `Q23-*`
and `N01-*` to `N17-*`). Each is a typed record: the id, the question
in plain words, the statement, the params, the shape, and a `reason`
when zero rows come back. A story anchor may name a record; a story
finder may not — Q02, the finder, names nothing.

A shape is what a panel draws: `rows` a table, `quote` a text with its
record, field and place, `list` a set of records, `pair` two things
and what joins them, `tree` one thing and what hangs from it, `chain`
a line of resolutions, `bars` counts side by side, `dots` k of n,
`value` a number with its rule, `path` a walk through the graph,
`empty` no rows, with the reason shown.

The lint refuses a statement the declared model does not hold: every
statement is planned against the store's own ontology first, so a
question cannot answer nothing silently again. A query that returns
no rows carries its reason, on file in `queries/results/` and in the
bake.

## The numbers, and their rules

The reader meets the number and its rule (R2). A number prints with
the rule it was counted under, in words; where two sources give two
numbers, the siege settles them with a query and the page prints one
with its rule. Act 7 prints three counts of one man under three
rules — the records whose sentence carries the purchase, the records
that name him, and the records that reach him or any spelling that
resolves to him — and never one bare figure. A reading whose
confidence is under 0.50 is named weak in the note (K06).

## The bake

No engine runs in the page. The bake writes
`article/data/acts.json` from the store (kolofon/004 D6): per act,
its named queries with the statement, the question in plain words, a
short label for the tab, the result in its shape, the numbers by
rule, and the confidence of the reading when it has one; beside the
acts, the attribution of the five datasets and their licences, the
plate's catalogue row, and the reveal — the questions of the acts in
order, and the paths of five of them.

The prose of each act is not in that file. It lives in
`article/content/prose/`, one file per act, marked provisional, and
both editions read it there: the interactive page and the text
edition (`read.html`, the page a reader without JavaScript gets)
parse the same files (R19). The morning's refinement of a file
reaches both editions.

The plate is drawn from the catalogue row the bake carries — the
record's leaves, its writing lines and its holes — with the
designer's proportions as the fallback for a row that does not carry
them, and the page says which it used (R17).

## Where the article stands today

The bake has not run from the store yet. `article/data/acts.json` is
a fixture: it is marked `"fixture": true`, its digest line says
`fixture-not-the-store`, and every statement it carries is marked
`provisional: true`. The page says so where it matters: the masthead
prints "fixture data, not the store" beside the digest, and the
statement sheet says the statement is a placeholder written by hand
that has not run against the graph (R18). The acts of the fixture
carry their queries for acts 1 and 2; acts 3 to 10 carry none yet.
The bake replaces the fixture's statements wholesale: they become the
query files' statements, copied, and the fixture marks come off.

Provisional, and marked so in the files:

- The prose of every act, and of the cover, the object note, the
  about note, the footer and the afterword
  (`article/content/prose/`).
- The general knowledge, one marked draft per slot in
  `article/content/general-knowledge.md` (R4). Nothing of it enters
  the graph.
- The fixture's statements and results, until the bake lands.

Not provisional: the structure of the acts, the book of queries, the
shapes, the rules of publication, and the store's own numbers once
the bake carries them.

## The rules of publication

1. **The page builds only from the public tables and the store,
   never from a withheld list** (kolofon/001 D6). The hand-off gate
   emptied the columns the project does not publish, and the page
   never reaches past them.
2. **The records of Cigugur are listed for the review that
   publication needs** (kolofon/000 D12). They are a living
   religious community's law and history; the page prints counts
   where a name would be.
3. **DREAMSEA is non-commercial, with credit, and its images are
   never shown.** The footer names the five datasets and their
   licences, as the bake's attribution carries them.
4. **A string the page prints that comes from the store is compared
   with the store by code points.** The bake fails when a printed
   string is not among the store's names; the prose is exempt,
   because it is marked provisional (R21).
5. **Nothing secret.** No key, no token, no closed-source material;
   the page is built offline and opens without a network.

## The lints of the build

`article/scripts/lint-article.mjs` runs before the vite build, and
the build fails on any of these:

- a number typed into the page's source where text renders — the
  page's numbers, rows and quotations come from the baked data;
- a thread that names a query which returned no rows, or a thread
  whose pin sits on no sentence of its act's prose;
- a zero-row answer that carries no reason;
- the prose living twice — if the bake carries prose, it must equal
  the file's text, and the acts of the bake and the act files must
  cover one another;
- an act with no movement or no title, or a movement or title that
  differs from the prose file's front matter;
- a source line that states a record count other than the query's
  row count, and a quoted field name that is no field of that record
  in the dataset's table;
- a row or a quotation that prints a name the store does not hold,
  byte for byte (R21's stopgap; the bake carries the authoritative
  check);
- once the fixture marks are off, a statement that differs from its
  query file's statement;
- a plate claim about a record or a field the store does not hold,
  and a reveal walk that steps through a node, a label or a relation
  type the store does not hold.

## The page, in one paragraph

The plate floats behind the words. The prose scrolls in movements;
each act's thread runs from a sentence of the prose to its evidence
panel, where the named query's result sits in its shape with the
statement one click away. The chapters index opens the acts as a
sheet. Sound is an option, off unless the reader asks for it (K22),
and it follows what actually plays. A reduced-motion preference
stills the page, and the text edition carries the same article as
plain text with one line per piece of evidence.
