# The pipeline

One command: `mise run build`.

    readings -> native -> projection -> import -> the model -> kolofon.rl

Everything after the read runs offline. The read is the only step
that talks to a model, and it stops without the key.

## Inputs, committed

- `data/normalized/*.csv` — ten tables, the hand-off from the private
  build, gated (no gazetteer persons, no private collectors, no
  proofreader names, no image links). `MANIFEST.json` carries each
  table's rows, sha256 and licence.
- `data/calls/<schema-hash>.jsonl` — the read cache. One line per
  request: the schema hash, the key (class, record, index, state
  hash), the exact request, and the response with account metadata
  scrubbed.

## The read

`kolofon read` posts one request per state to the extraction
endpoint and appends to the cache. The key comes from the
environment; without it, the step stops. A rerun makes no call: the
cache is an append log and the reader supersedes, so the last good
line for a key wins and a truncated read is taken again. The schema
(`schema.toml`) fixes the fields, and its sha256 keys the cache — so
that file never changes.

## The readings

`src/domain/readings.ts` turns cache lines into relation rows. The
law runs here: a value that does not occur verbatim in its state
produces no row, only a failure record — and a value that names a
manuscript is not a work at all. Custody is one sentence per state;
acquisition and content are one record per state.

## The native rows

`src/domain/native.ts` turns the committed columns into relation
rows, one emitter per mapped column, through
`data/decisions/mapping.csv`. `Anonymous` and empty mean not stated:
no edge. Refused columns are refused in the mapping, with the note
that says why.

## The projection and the import

`src/domain/vault.ts` writes the rows as CSVs under `data/import/`
(uncommitted) and one `relate import` builds `kolofon.rl`: a
streaming pass, no WAL, no write transactions. A node's name is the
literal and it is the node's id, so the import refuses a duplicate
identity and an endpoint it cannot resolve. `data/store-manifest.json`
records the counts; `mise run check` makes the store prove them.

## The model

The build then opens the store once for writing and gives it its
model: `db.ontology.set` stores the document from `ontology.yaml`, and
`db.ontology.apply` makes it the store's graph type — 163
constraints. The schema declaration is in `ontology.yaml`; the store
carries it; `docs/model.md` is written from it.

## The laws

`mise run check` prints one line per law and exits 0 when they hold.
See `docs/laws.md`. `mise run digest` hashes the engine's own text —
every node and every relation with all its properties — and prints
how many rows it hashed, so two builds can prove they built the same
vault and a short answer can never pass for a whole one.

## The questions

`mise run query` runs the twenty-three questions, and
`mise run blocks` checks the story blocks' anchors. Each statement is
planned with `EXPLAIN` first: a name the declared model does not
hold is refused in the engine's own words, so a question cannot
answer nothing silently again. The answers land in `queries/results/`
and the blocks' verdict in `docs/outline-check.md`.
