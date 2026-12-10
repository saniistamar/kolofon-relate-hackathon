# AGENTS.md

Kolofon turns five open manuscript datasets into one Relate store.
Prose becomes a relation only as a verbatim span of the prose. This
file states the laws and the commands; `docs/` states the why.

## The laws

The check command prints one line per law and exits 0 when they hold.

1. **A read is a span, or it is nothing.** An inferred row counts only
   when its value occurs verbatim in the state it was read from.
2. **Evidence rides the edge.** Every relation says where it came
   from; a relation read from prose also carries the sentence, the
   span and the model's confidence.
3. **A shared relation is earned.** A column joins a relation only
   with a written note on what its dataset means by it
   (`docs/fields.md`). Meanings differ, relations stay apart.
4. **Every relation target is a named node.**
5. **The store gives back what the projection wrote.** Its counts per
   label and per type equal `data/store-manifest.json`.
6. **Nothing secret.** A tracked file carries no key's value.
7. **The manifest agrees.** Every table's row count and sha256 in
   `MANIFEST.json` are true.
8. **Every relation carries its evidence.**
9. **The store agrees with the declared model** (`ontology.yaml`).
10. **No result is silently short.** The digest prints how many rows
    it hashed.

Two sit above the ten, because no program can check them:

- **Identity is the literal.** Two spellings are two nodes. The only
  joins past the literal are the ones a dataset publishes. No merges.
- **A read adds no fact the record does not carry.** Inference fills
  gaps; it does not interpret.

## The commands

    mise run build       # rebuild kolofon.rl from data/, offline
    mise run check       # the laws; exit 0 when they hold
    mise run digest      # hash every row; prints how many it hashed
    mise run query       # one named question, or all of them
    mise run blocks      # the eight story blocks and their anchors
    mise run read        # model reads of the prose; needs the key
    mise run diorama     # write diorama.html: one file, the vault
    mise run test        # the test suite

## Where things live

- `ontology.yaml` — the declared model: labels, relation types,
  endpoints, property keys and types, and the prose that explains
  them. The store applies it as its graph type.
- `data/normalized/` — the ten tables, one per source view, with
  `MANIFEST.json`: row count, sha256 and licence for each.
- `data/calls/` — the read cache. It is the record; never hand-edit
  it. Its key is the sha256 of `schema.toml`.
- `data/decisions/mapping.csv` — column to relation, with the note
  that earns it. `docs/fields.md` holds the notes in full.
- `kolofon.rl` - the store: 122,487 nodes, 121,290 relations.
- `queries/` — the twenty-three questions, their results, and the
  lint that refuses a statement the model does not declare.
- `analysis/blocks.yaml` — the eight story blocks and their anchors.
- `diorama.html` — one file: the engine, the vault, and the explorer
  over both.
- `docs/model.md` — the model, generated from `ontology.yaml`.
- `docs/laws.md`, `docs/pipeline.md`, `docs/fields.md`,
  `docs/relate.md` — the laws, the pipeline, the earning notes, and
  how this build uses the engine.

## House rules

- TypeScript on Effect 4.2.1, exact versions, a lockfile. No
  floating ranges.
- The engine is the `relate` binary, pinned by mise. Every call goes
  through one service: it checks the version, feeds statements on
  stdin, lifts the row cap, and reads the error envelope.
- Rebuilds are deterministic: two builds, the same store and the same
  digest.
- `schema.toml` never changes: its sha256 keys the paid read cache.
- Nothing secret here: no key, no token, no closed-source material.
- Dates are spans as printed. No calendar conversion.
