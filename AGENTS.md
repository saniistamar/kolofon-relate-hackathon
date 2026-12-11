# AGENTS.md

Kolofon turns five open manuscript datasets into one Relate store,
built in four layers, and publishes two pages over it: the article and
the explorer. Prose becomes a mention at a place; an interpretation
names its source and its confidence; the resolution layer writes leads
and merges nothing. This file states the laws and the commands;
`docs/` states the why.

## The laws

The check command prints one line per law and exits 0 when they hold.
The laws are decided as pure functions in `src/domain/laws.ts`; the
check gathers the rows, counts and texts and asks each function.

1. **Every statement traces to the dataset.** A Record or Page reaches
   its Table and the Table its Dataset; a layer-1 relation carries
   `origin` and `field`; a Mention carries its Record, `field`, `start`
   and `end`; an interpretation names its source and its confidence; a
   lead names its heuristic and its basis.
2. **A mention's place holds its string.** The field's text, from
   `start` to `end`, is the string of the Name.
3. **An interpretation never leaves its input.** Its mention lies in
   the record and the field the source read; a pattern's mentions sit
   in the dataset and fields the pattern declares.
4. **Identity is the literal.** No two Names share one string. No
   merges.
5. **Nothing merges.** The resolution layer adds relations only: the
   count of every label is the same before and after its rows.
6. **Every lead is declared and grounded.** A lead's type is a declared
   type of resolution, its heuristic a declared name, and its basis is
   not empty.
7. **The store agrees with the declared model.** The document the store
   holds is the document `ontology.yaml` declares; every row uses a
   declared label, type, property key and property type; and
   `docs/model.md` is the declared model with the store's own counts.
8. **The store gives back what the projection wrote.** The counts per
   label, per type and per heuristic equal the build's records.
9. **Two builds, one digest.** The check recomputes the store's digest
   and compares it with the digest the build recorded.
10. **Every question of the article is a question its bake ran.** Each
    question file in `article/queries/` has an answer in the baked data,
    and an empty answer carries its reason.
11. **No result is silently short.** The digest hashed every node and
    relation, and a zero-row answer carries its reason.
12. **Nothing secret, and the manifest agrees.** A tracked file
    carries no key's value, and every table's row count and sha256 in
    `MANIFEST.json` are true.

Two sit above the twelve, because no program can check them:

- **Identity is the literal.** Two spellings are two nodes. The only
  joins past the literal are the ones a dataset publishes. No merges.
- **A read adds no fact the record does not carry.** An interpretation
  is attributed, not asserted; inference fills gaps, it does not
  interpret.

A lint stands beside the second: the code of a heuristic holds no
string of the store outside the notation a dataset declares, the
declared heuristic names, the Terms, and the model's own vocabulary.
It matches whole literals of two characters or more, reads the store's
values from the Name labels only, and scans the non-test files of
`src/domain/resolution/` only. The pattern words of layer 2 sit
outside it by construction, because they are values by design: they
are the Terms the interpretations write, not strings a heuristic
guesses. The check prints it as `lint:`.

## The commands

    mise run setup       # install the tools and the packages
    mise run compile     # type-check and compile to dist/
    mise run build       # rebuild kolofon.rl from data/, offline
    mise run check       # the twelve laws; exit 0 when they hold
    mise run digest      # hash every row; prints how many it hashed
    mise run model       # write docs/model.md from ontology.yaml
    mise run sqlite      # the table view: the data in SQLite, before the graph
    mise run test        # the test suite
    mise run typecheck   # type-check without emitting
    mise run query -- <name>   # one named query, by the book's id
    mise run questions   # every named query with the lint; writes queries/results/
    mise run article     # bake article/data/article.json from the store
    mise run dev         # serve the article page live on port 4319
    mise run page        # lint the article, build the page, write read.html
    mise run gate        # the gate on the built page
    mise run serve       # the store read-only over HTTP and MCP

`mise run read` posts the model reads and needs `OPENROUTER_API_KEY`;
it is the only step that talks to a model, and it stops without the
key. Two rounds have run: the catalogue reads (1,212 lines under
`schema.toml`) and the colophon read — 2,485 states for 0.27 US
dollars under `schema-colophon.toml`, with the model
`cloudflare/clairic`. Both caches are committed.
The `diorama` task is retired: the page moved to `explorer/`.
The two pages build inside the pnpm workspace:
`pnpm --filter article build` and `pnpm --filter explorer build`.
The article's own tasks run the same way: `pnpm --filter article dev`
serves it, `pnpm --filter article test` runs its own tests.

## Where things live

- `ontology.yaml` — the declared model: 9 labels, 30 relation types,
  their endpoints, property keys and types, and the prose that explains
  them. The build applies it as the store's graph type.
- `data/normalized/` — the twelve tables, one per source view or
  fetch, with `MANIFEST.json`: row count, sha256 and licence for
  each. The tables are read, not written.
- `data/calls/` — the read caches. They are the record; never
  hand-edit them. `dbdcfb4f481cd5c2.jsonl` is keyed by the sha256 of
  `schema.toml`; `c23fb83ed54fd3e1.jsonl`, the colophon round, is
  keyed by the sha256 of `schema-colophon.toml`. A schema file never
  changes.
- `data/decisions/verdicts.csv` — the ledger of verdicts. A `reject`
  suppresses the lead of that pair; an `accept` marks it decided; the
  build reads the file.
- `data/resolution/report.json` — per heuristic: what it resolved,
  what it refused, and why; the interpretation layer's counts; the
  pairs that fired.
- `data/sqlite/` — the table view: the data before the graph, in
  SQLite. A build product, ignored, written by `mise run sqlite`.
- `src/domain/native.ts` — layer 0 and layer 1: the register of fields
  as emitters, one per dataset. The notes that earn each column its
  relation are `docs/fields.md`.
- `src/domain/interpretation.ts` — layer 2: mentions by rule B and the
  declared patterns.
- `src/domain/sqlite.ts` — the table plan: the twelve tables as they
  stand, and the layer-2 mentions and readings as two more tables.
- `src/platform/sqlite.ts` — the writer: the plan goes to a SQLite
  file, and the digest is taken over the plan's text.
- `src/domain/resolution/` — the resolution layer, one heuristic per
  file, each naming the properties it reads.
- `src/domain/laws.ts` — the twelve laws as pure functions; the check
  and the negative tests both call them.
- `src/platform/relate.ts` — the one service that talks to the engine.
- `queries/` — the forty named queries of the book, their results, and
  the lint that refuses a statement the declared model does not hold.
- `article/` — the article: the Vite page, its own questions in
  `article/queries/`, the bake that writes `article/data/article.json`,
  and one file a chapter in `article/content/chapter/`. The contract is
  `docs/article.md`.
- `explorer/` — the explorer: the engine in the page, the store as a
  compressed asset, the five powers, the query book, the statement box.
- `kolofon.rl` — the store: 241,104 nodes, 362,061 relations.
- `docs/model.md` — the model, generated from `ontology.yaml`. Do not
  edit it by hand.
- `docs/laws.md`, `docs/pipeline.md`, `docs/fields.md`,
  `docs/relate.md`, `docs/layers.md`, `docs/article.md` — the laws,
  the pipeline in four layers, the earning notes, the engine's use and
  limits, the register of resolution, and the article's contract.

## House rules

- TypeScript on Effect 4.2.1, exact versions, a lockfile. No floating
  ranges. No new dependency without a reason you can defend.
- The engine is the `relate` binary, pinned by mise. Every call from
  the pipeline goes through the one service: it checks the version,
  feeds statements on stdin, lifts the row cap, and reads the error
  envelope. The explorer runs the same engine from
  `@relate/relate-wasm` 1.6.0.
- Rebuilds are deterministic: two builds, one digest.
- `schema.toml` and `schema-colophon.toml` never change: a schema
  file's sha256 keys its paid read cache.
- Nothing secret here: no key, no token, no closed-source material.
- Dates are spans as printed. No calendar conversion.
- A string that the page prints and the store holds is compared by
  code points, never by what the terminal renders.
