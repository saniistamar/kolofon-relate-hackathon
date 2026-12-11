# The product note

<!-- impeccable:product-schema 1 -->

## What this is for

Five open datasets about Nusantara manuscripts — the British Library
catalogue, DREAMSEA, the Balinese Wikisource, Wikidata, and the KB
gazetteer — describe the same manuscripts from different desks, and
no desk talks to another. Kolofon projects them into one Relate
store, built in four layers, and publishes two pages over it. The
article answers one question a stranger can hold — a king on Bali
gave away two palm-leaf books, and twenty-eight years later a shelf
in London held them; what happened in between, measured — and the
explorer is the instrument the team works the store with.

## Who it is for

**The reader who knows nothing of graphs** gets the article. It reads
as a list of chapters, one screen each: a short primer on the left that
sets the scene, and the evidence on the right, a tab apiece and five to a
chapter at most. Every count is fed by the article's own questions,
baked from the store, so the reader never has to trust a figure they
cannot check. The reveal shows them, once, what was walking underneath.

**The team that works on the graph** gets the explorer: the Relate
engine running in the page over the store's own rows, read-only.
They search a name, grow one hop from a selection, read the evidence
on a relation, narrow the desk with the lens, find the path between
two nodes — and run the book's forty named queries from a picker,
with a statement box beside it that refuses a write. The explorer
stays the team's instrument; the article is the public door, and its
last chapter holds that door open to any reader.

## The two surfaces

- **The article** (`article/`) runs no engine. The bake writes
  `article/data/article.json` from the store — per question, the
  statement as it ran, the question in plain words, the columns and the
  rows, and the reason when the answer is empty — with the catalogue's
  own words on the records the page quotes. The page and the text
  edition read it at build time. A chapter is one file in
  `article/content/chapter/`, and both editions read it there.
- **The explorer** (`explorer/`) boots `@relate/relate-wasm` 1.6.0 and
  fetches the store as a compressed asset of 5.54 MB, baked and
  committed beside the page. Five powers carried from the diorama:
  search any node, grow one hop, evidence on a relation, the lens by
  label, the path between two nodes within six hops.

Both are Vite projects in the pnpm workspace, the article on React
and the explorer on vanilla TypeScript, built offline; nothing phones
home. Verified in Edge, headless,
through `playwright-core`; Firefox and Safari are untested.

## What the store holds

`kolofon.rl` is rebuilt offline by `mise run build` from committed
inputs: the twelve normalized tables and the two read caches. Today it
holds 241,104 nodes and 362,061 relations over 9 labels and 30
relation types, in four layers:

- **Layer 0** — the five datasets as nodes, their twelve tables, and
  a path from every row back to them.
- **Layer 1** — the structure: records, pages, colophons,
  publications, and one Name per string, joined by twenty-one
  relation types, each carrying `origin` and `field`. The layer
  stops at the sentence and does no entity resolution between
  datasets.
- **Layer 2** — the interpretation: 9,429 mentions, each an address
  in a field, and 10,582 readings, each naming its source and its
  confidence — 4,304 from the catalogue reads, 1,558 from the
  colophon read round, 4,720 from six declared patterns.
- **The resolution layer** — the leads: 691 folds, 42 identifier
  forms, 50 near names, 12 gloss leads, 29,051 kinds — each
  naming its heuristic and its basis. Nothing merges; the count of
  every label is the same before and after the layer runs.

The twelve laws hold all of it; `mise run check` prints one line per
law, and each has a negative test. The resolution report and the
query book's results are committed, so the store's account of itself
can be read, not just trusted.

## What is deliberately not there

- **No merges, and no entity labels.** `Manuscript`, `Person`,
  `Place`, `Work`, `Collection` are unused. Two spellings are two
  Names, and a resolved family is read through its leads. The reader
  can refuse a lead; the ledger is theirs.
- **No engine in the article, and no write from the explorer.** The
  article reads the bake; the explorer is read-only by construction.
  One store, one truth, and nothing to drift.
- **No deploy from the repo.** The pages are static files built
  offline and published to Cloudflare Pages from a scratch folder
  (kolofon/004 R28); nothing of the publication enters the repository.
- **No withheld material.** The page builds only from the public
  tables and the store (kolofon/001 D6); the hand-off gate emptied
  the columns the project does not publish. DREAMSEA's images are
  never shown; the records of Cigugur, a living community's law and
  history, print as counts, as their review settled (kolofon/000 D12).
- **No read past its ceiling.** The colophon round read 2,485 states
  for 0.27 US dollars under `schema-colophon.toml`, and stopped
  there.
- **No corrected Wikisource index.** The fetch was not reached, so
  the index parameters stay unsound on the pages item 33 rules out;
  the trusted-page rule keeps them off the records it does not
  trust.
- **No calendar conversion, no source that is not open, no key or
  token in a tracked file.** Dates travel as printed; the licence of
  every table is named in the manifest; the footer names the five
  datasets and their licences.
- **No fact the record does not carry.** The name of the Raja of
  Buleleng is not on the page, because the catalogue gives only a
  title; the general knowledge is cited where the page uses it,
  marked `W` or `C` and listed in the footer's notes, and none of it
  enters the graph.

## Where it stands

The store is green: the twelve laws pass, and the book's forty queries
answer. The bake has landed: the article's data carries the store's
digest, every question has its answer, and the statements on the page
are the question files' own. The contract is `docs/article.md`.
