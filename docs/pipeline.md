# The pipeline

Three steps, one command: `mise run build`.

    readings -> native -> import -> kolofon.rl

## Inputs, committed

- `data/normalized/*.csv` — ten tables, the hand-off from the private
  build, gated (no gazetteer persons, no private collectors, no
  proofreader names, no image links). `MANIFEST.json` carries each
  table's rows, sha256 and licence.
- `data/calls/<schema-hash>.jsonl` — the read cache. One line per
  request: the schema hash, the key (class, record, index, state
  hash), the exact request, and the response with account metadata
  scrubbed.

## readings

`src/kolofon/readings.py` turns cache lines into relation rows. The
law runs here: a value that does not occur verbatim in its state
produces no row, only a failure record. The cache is an append log;
the reader supersedes: the last good line for a key wins, and a
truncated read is taken again on the next run. Custody is one
sentence per state; acquisition and content are one record per
state. The schema (`schema.toml`) fixes the fields; its sha256 keys
the cache.

## native

`src/kolofon/native.py` turns the committed columns into relation
rows, one emitter per mapped column, through
`data/decisions/mapping.csv`. `Anonymous` and empty mean not stated:
no edge. Refused columns are refused in the mapping, with the note
that says why.

## import

`src/kolofon/project.py` writes the rows as CSVs under `data/import/`
(uncommitted) and runs one `relate import`: a streaming pass that
builds `kolofon.rl` — the committed store — with no WAL and no write
transactions. A node's name is the literal, and it is the node's id:
the import refuses a duplicate identity and an endpoint it cannot
resolve. `data/store-manifest.json` records the counts; `mise run
check` makes the store prove them.

## check

`mise run check` prints the laws and exits 0 when they hold. See
`docs/laws.md`. `python -m kolofon digest` hashes the canonical
export — every node and relation, properties and all — so two builds
can prove they built the same vault.

## read

`python -m kolofon read` is the only step that touches the network.
It takes `OPENROUTER_API_KEY`, one request per state, appends to the
cache, and a rerun makes no call. Everything after it runs offline.
