# Kolofon

Five open datasets about Nusantara manuscripts. One graph in four
layers. An agent can search it and follow it, every fact it finds
carries the sentence it was read from, and nothing merges: two
spellings are two nodes, and a lead between them names the structure
that holds it.

The datasets describe the same manuscripts from different desks. The
British Library catalogued them. DREAMSEA photographed them. Wikisource
proofreads them. Wikidata knows the items. The KB gazetteer knows the
names. No desk talks to another. Kolofon projects them into one store,
layer by layer, and keeps the receipts when it does.

## The store, in four layers

`kolofon.rl` is a Relate store built by `mise run build`, offline, from
committed inputs. Today it holds 241,104 nodes and 362,061 relations
over 9 labels and 30 relation types; the digest hashes 603,165 rows,
and two builds give one digest.

- **Layer 0 — the raw datasets.** Every dataset is a node, every table
  a node, and every record carries `READ_FROM` to its table and
  `TABLE_OF` to its dataset. A row is a locator on the relation, never
  a node. Layer 0 interprets nothing.
- **Layer 1 — the structure.** The register of fields
  (`docs/fields.md`) says what each dataset means by each column, and
  one emitter per column turns cells into relations and properties.
  Every relation carries `origin` and `field`. The layer stops at the
  sentence: it does not say what a sentence means, and it does no
  entity resolution between datasets.
- **Layer 2 — the interpretation.** Mentions (`MENTIONS` and
  `HAS_STRING`) carry the address of a string in a field. A source — a
  model read or a declared pattern — reads a place and writes
  `INTERPRETED_AS` to a Term, with its source and its confidence. The
  colophons of DREAMSEA are read too: 2,485 states for 0.27 US
  dollars under `schema-colophon.toml`, and every value that came
  back entered layer 2 with its source and its confidence. The layer
  is attributed, never asserted, and disposable.
- **The resolution layer.** Six declared heuristics read eight
  structural properties of the graph and write leads beside the
  strings: `FOLDS_TO`, `FORMS_TO`, `VARIANT_OF`, `GLOSS_OF`, `USED_AS`.
  A lead carries `heuristic` and `basis`. Nothing merges; the count of
  every label is the same before and after the layer runs. The register
  is `docs/layers.md`.

Identity is the literal. A node's name is the string as printed, and
the only joins past the literal are the ones a dataset publishes. The
twelve laws hold the build to this; `mise run check` prints one line
per law, and each law has a negative test. `docs/laws.md` is the list.

## The article

`article/` is the public page: one list of chapters, one screen a
chapter, the words on the left and the evidence on the right. The words
only set the scene: each chapter carries five tabs of evidence at most,
and the widget is the chapter. Every count is fed by the article's own
questions (`article/queries/`). No engine runs in the page: the bake
writes `article/data/article.json` from the store, and every number, row
and quotation on the page comes from that file. A chapter is one file in
`article/content/chapter/`, and both the interactive page and the text
edition read it there. The contract is `docs/article.md`.

## The explorer

`explorer/` is the team's instrument on the same store. The Relate
engine runs in the page from `@relate/relate-wasm`, and the store's
rows ride beside the page as a compressed asset of 5.54 MB, baked by a
script and committed. Five powers: search any node, grow one hop from
a selection, evidence on every relation, the lens by label, and the
path between two nodes. Beside them, the query book: the forty named
queries' baked results, and a statement box that runs read-only against
the live store.

## The table view

The store is a graph, and reading it means traversing it. `mise run
sqlite` writes the same data as tables, before the graph: the twelve
normalized tables as they stand, and the interpretation layer's
mentions and readings as two more tables. Nothing merges, nothing is
resolved, and nothing after the store is in it. The file is a build
product, it is ignored, and two builds give one digest. The contract
is `docs/pipeline.md`.

## The commands

Run them from the repository root:

    mise run setup       # install the tools and the packages
    mise run compile     # type-check and compile to dist/
    mise run build       # rebuild kolofon.rl from data/, offline
    mise run check       # the twelve laws; exit 0 when they hold
    mise run digest      # hash every row; prints how many it hashed
    mise run model       # write docs/model.md from ontology.yaml
    mise run sqlite      # the table view: the data in SQLite, before the graph
    mise run test        # the test suite
    mise run query -- Q01-citations   # one named query
    mise run query -- --all           # the book, with the lint
    mise run article     # bake article/data/article.json
    mise run dev         # serve the article page live on port 4319
    mise run page        # lint the article, build the page, write read.html
    mise run gate        # the gate on the built page

The two pages build inside the workspace:

    pnpm --filter article build     # lint, text edition, vite build
    pnpm --filter article gate      # the gate, on the built page
    pnpm --filter article test      # the article's own tests
    pnpm --filter explorer build    # vite build

A clean clone rebuilds everything with no network and no key. The
inputs are committed: the normalized tables and the two read caches.

## The data

| Path | What it is |
| --- | --- |
| `data/normalized/` | the twelve tables, one per source view or fetch, plus `MANIFEST.json` |
| `data/calls/` | the read caches, one per schema file; the record of what was read and what came back |
| `data/decisions/verdicts.csv` | the ledger of verdicts: a `reject` suppresses a lead's pair, an `accept` marks it decided |
| `data/resolution/report.json` | per heuristic: what it resolved, what it refused, and why |
| `data/store-manifest.json` | the counts the store answers for |
| `ontology.yaml` | the declared model: 9 labels, 30 relation types |
| `kolofon.rl` | the store |
| `queries/` | the forty named queries, their results, and the lint |
| `article/` | the article: the page, its own questions, the bake, one file a chapter |
| `explorer/` | the explorer: the engine in the page, the store beside it |
| `src/` | the pipeline, in TypeScript on Effect |
| `docs/` | the laws, the pipeline, the register, the layers, the article contract |

## Licences

Every table names its licence in `data/normalized/MANIFEST.json`. The
five sources here are open: British Library catalogue metadata (CC0
1.0), DREAMSEA (CC BY-NC 4.0), Balinese Wikisource (CC BY-SA 4.0),
Wikidata (CC0 1.0), and the KB gazetteer (CC BY 4.0). Sources that are
not open are not here at all. The page builds only from the public
tables and the store, never from a withheld list.

## Licence

MIT. See `LICENSE`.
