# The pipeline

One command builds the store: `mise run build`. It compiles, then
rebuilds `kolofon.rl` from `data/`, offline. Everything runs offline
except the reads, which are cached and committed.

    data/normalized + data/calls
        -> layer 0: the raw datasets
        -> layer 1: the structure
        -> layer 2: the interpretation
        -> the resolution layer: the leads
        -> projection, import, the model
        -> kolofon.rl

The layers stand in this order and each can be removed without
touching the ones before it. Delete the resolution layer's rows and
layers 0 to 2 are whole and true.

## The inputs, committed

- `data/normalized/*.csv` — the twelve tables, one per source view or
  fetch, with `MANIFEST.json`: rows, sha256 and licence per table.
  The tables are read, not written: law 12 holds their bytes.
- `data/calls/dbdcfb4f481cd5c2.jsonl` — the catalogue read cache,
  1,212 lines, keyed by the sha256 of `schema.toml`.
- `data/calls/c23fb83ed54fd3e1.jsonl` — the colophon read cache,
  2,485 lines, keyed by the sha256 of `schema-colophon.toml`.

One line per request in either cache: the schema hash, the key
(class, record, index, state hash), the exact request, and the
response with the account metadata scrubbed. A schema file never
changes, and a schema file's sha256 keys its cache.

## Layer 0 — the raw datasets

Writes `Dataset` (5), `Table` (12), `TABLE_OF` and `READ_FROM`, all
from `MANIFEST.json`. A dataset is a node, not a property value; a row
is a locator on `READ_FROM` (`row`), never a node. A DREAMSEA Record
carries two `READ_FROM` relations, one per table. The layer
interprets nothing, and it writes nothing that the manifest does not
declare.

## Layer 1 — the structure

The register of fields (`docs/fields.md`) says what each dataset means
by each column; one emitter per dataset turns the cells into rows
(`src/domain/native.ts`). The layer writes `Record`, `Page`,
`Colophon`, `Publication` and `Name`, and the layer-1 relations:
`IDENTIFIED_BY`, `TITLED`, `CONTAINS`, `HAS_PAGE`, `HAS_COLOPHON`,
`DESCRIBED_IN`, `HELD_BY`, `LOCATED_IN`, `ORIGINATED_IN`, `WRITTEN_IN`,
`IN_SCRIPT`, `AUTHORED_BY`, `COPIED_BY`, `SPONSORED_BY`, `COPIED_AT`,
`IN_COLLECTION`, `RELATED_TO`, `EXHIBITED_IN`, `HAS_SUBJECT`,
`MENTIONS` and `CALLED`. Every relation carries `origin` and `field`;
a relation fed by an item carries `slot`; a located relation carries
`level`; `CONTAINS` carries `script_as_written`; `CALLED` carries
`table` and `row`, because it does not start at a Record.

What the layer refuses:

- A value that states nothing — empty, `Anonymous`, `none`, `n/a`,
  `-` — makes no edge and no node.
- A column with no earning note joins no relation. The register is
  the agreement.
- No entity resolution between datasets. Two datasets may write one
  string; the string is one Name, and the datasets stay apart.
- No reading of a sentence. The layer stops at the sentence: it says
  that a field holds a string at a place, never what the sentence
  means. The verbs, roles and dates that v0 put on prose edges leave.
- A Wikisource index's parameters ride only on a trusted page (the
  title fits the scan); otherwise the Record stands with no
  properties from it.

## Layer 2 — the interpretation

The interpretation step (`src/domain/interpretation.ts`) turns the
cache lines into mentions and readings. A mention is an address: the
Record, the field, and `start` to `end` in it. Rule B finds the
whole-word places of an answer that carries no span, so an
interpretation always has a place to sit. The layer writes `MENTIONS`
and `HAS_STRING` from the Record, and `INTERPRETED_AS` from the
Mention to a Term, with `source`, `confidence` and, when the source
gives one, a `value`.

Two sources exist. A read is one run of the model over one text:
custody per sentence, acquisition and content per record. A pattern
reads the form of one value and needs nothing from outside it; six are
declared — the ruler title, the bracket gloss, the monk or novice
title, the shelfmark after "Cf.", the four-digit year, and the
collection word.

The colophons of DREAMSEA are read as well: 2,485 states, the fields
`signature`, `checker` and `act_of_copying`, under
`schema-colophon.toml` with the model `cloudflare/clairic`, for 0.27
US dollars under the ceiling of 5. Every value that came back entered
layer 2 like any other reading, with its source and its confidence.

Today the layer holds 9,429 mentions and 10,582 interpretations:
4,304 from the catalogue reads, 1,558 from the colophon read, and
4,720 from the patterns.

What the layer refuses:

- An interpretation never leaves its input: it compares nothing, not
  two records, not two datasets, not two strings. Law 3 holds it to
  the place it was made from.
- An interpretation attaches to a Mention and to nothing else. A Name
  is one node for a string; a reading on it would speak for every
  record at once.
- The layer is disposable: delete one read's lines or one pattern's
  output and layer 1 is whole.

## The resolution layer

Six heuristics, one per file under `src/domain/resolution/`, each
naming the structural properties it reads. The layer writes leads
beside the strings — `FOLDS_TO`, `FORMS_TO`, `VARIANT_OF`,
`GLOSS_OF`, `USED_AS` — and every lead carries `heuristic` and
`basis`. The register, the properties, and what each heuristic
resolved and refused on this store are `docs/layers.md`.

What the layer refuses:

- A merge. The count of every label is the same before and after the
  layer runs (law 5); a resolved family is read by traversal.
- A value we know. A heuristic names no string of the store outside
  the notation a dataset declares; the lint beside the laws holds the
  heuristic sources to it.
- The KB at a distance (item 53). A place resolves to a gazetteer
  identifier only by its label, as printed or after the fold.
- A label that several identifiers answer to stops the lead at the
  label (item 52); only one identifier lets it through.
- A mark of a script other than Latin survives the fold; a fold blind
  to the script joins 64 wrong groups in the DREAMSEA titles, and the
  measurement refused it.

The ledger `data/decisions/verdicts.csv` stands beside the layer: a
`reject` suppresses the lead of that pair, an `accept` marks it
decided, and the build reads the file. The report
`data/resolution/report.json` prints per heuristic what it resolved,
what it refused, and why.

## The projection, the import, the model

`src/domain/vault.ts` writes the rows as CSVs under `data/import/`
(uncommitted), and one `relate import` builds `kolofon.rl`: a
streaming pass, no WAL, no write transactions. The import's JSON
report is read back — the counts per label and per type must equal
the counts the projection wrote, and the rejected rows must be zero.
The build records the counts in `data/store-manifest.json` and the
digest of the store it wrote. It then opens the store once for
writing, stores the document from `ontology.yaml`, applies it as the
graph type, and writes `docs/model.md` (also on demand: `mise run
model`).

## The laws, the digest

`mise run check` prints the twelve laws, one line each, and exits 0
when they hold; the laws and their negative tests are `docs/laws.md`.
`mise run digest` hashes the engine's own text over every node and
relation, and prints how many rows it hashed. The bytes of
`kolofon.rl` change at every build; the digest is the gate, and the
build's recorded digest is what the check compares.

## The queries

`mise run query -- <name>` runs one named query of the book; `mise
run questions` runs all forty with the lint and writes
`queries/results/`. The lint plans each statement first: a name the
declared model does not hold is refused in the engine's own words, so
a question cannot answer nothing silently. A query that returns no
rows carries its reason, on file and in the results.

## The two bakes

No engine runs in the article. The article carries its own questions,
one file each in `article/queries/`, and `mise run article` bakes them:
`article/data/article.json` carries the store's digest — per question,
the statement as it ran, the question in plain words, the columns and
the rows, and the reason when the answer is empty — with the catalogue's
own words on the records the page quotes, the shelf, the custody count,
the licences and the plate's row. The page and the text edition read it
at build time. The prose is not in the file; the contract and the
publication rules are `docs/article.md`.

The explorer's bake (`pnpm --filter explorer bake`, after the root
package is compiled) reads the built store with the pinned binary and
writes the compressed asset beside the page: the meta with the digest
and the declared model, then the nodes and the relations, sorted. Two
bakes, one file. The build fails loudly when the asset is missing.

## The table view

`mise run sqlite` writes `data/sqlite/kolofon.sqlite`: the same data
before the graph. It holds the twelve normalized tables as they
stand, and the interpretation layer's mentions and readings as two
more tables. Nothing merges, nothing is resolved, and nothing after
the store is in it.

    data/normalized + data/calls
        -> the twelve tables, verbatim
        -> mention: the place, the field, the string
        -> interpretation: the term, the source, the confidence
        -> data/sqlite/kolofon.sqlite

A source table keeps its own columns and its own row order, and every
cell stays text: the file holds strings, and a number typed over a
shelfmark would be a lie about the source. The loader checks each
table against `MANIFEST.json` — the sha256 and the row count — with
the rule law 12 uses, so the view and the gate agree.

The file is a build product and is ignored. The digest is taken over
the plan's text, not over the file's bytes: two builds of the same
data give one digest, and the command prints it.
