# Kolofon

Five open datasets about Nusantara manuscripts. One graph. An agent can
search it and follow it. A story falls out of the searches.

The datasets describe the same manuscripts from different desks. The
British Library catalogued them. DREAMSEA photographed them. Wikisource
proofreads them. Wikidata knows the places. The KB gazetteer knows the
names. No desk talks to another. Kolofon makes them talk, and it keeps
the receipts when they do.

## The model

A manuscript is a node. So is a place, a collection, a work, a
language, a script, a name. A relation is a fact one dataset states
about one node: copied here, written in that, kept by them, given to
him.

Prose becomes a relation one way only: as a verbatim span of the text
it was read from. If the value is not in the text, there is no
relation. Evidence rides on the relation itself — which field, which
span, which sentence, how confident, and who said it first.

Three origins:

- `native` — a dataset column said so.
- `inferred` — a model read said so, and the span proves it.
- `decided` — we said so, in `data/decisions/`, in the open.

Identity is the literal. Two spellings are two people. No merges, no
guesses, no resolution. Boring on purpose. Boring survives.

## The vault

`kolofon.rl` is the vault: a Relate store, built by one streaming
`relate import` from the projected rows, committed here. Open it with
Relate — v1.5.0 is what this build was tested against — and query it
with Cypher, read-only:

    relate query "MATCH (m:Manuscript)-[r]->(p:Place) RETURN m.name, type(r), r.sentence LIMIT 5" --database kolofon.rl

A node's name is the literal as printed — a shelfmark, a title, a
place — and every relation carries its evidence: which field, which
sentence, which span, how confident, who said it first. The named
queries live in `queries/`, one file per question, each with its
question and parameters in a header.

## Commands

    mise run build   # readings + native rows + projection: rebuilds graph/
    mise run check   # one line per law; exit 0 when the laws hold
    mise run query -- queries/Q01-gifts.cypher
    mise run read    # model reads of prose; needs OPENROUTER_API_KEY

A clean clone rebuilds everything with no network and no key. The
inputs are committed: the normalized tables and the read cache. `read`
is the only step that talks to a model, and it stops without the key.

## The data

| Path | What it is |
| --- | --- |
| `data/normalized/` | The ten tables, one per source view, plus `MANIFEST.json` |
| `data/calls/` | The cache of model reads; the record of what was read and what came back |
| `data/decisions/` | Column-to-relation mappings, with the note that earns each one |
| `kolofon.rl` | The vault: the Relate store the build imports |
| `data/store-manifest.json` | What the store must hold; `check` makes it prove it |
| `queries/` | The named queries, their results, the block turns |
| `src/kolofon/` | The pipeline. Standard library only |

## Licences

Every table names its licence in `data/normalized/MANIFEST.json`. The
five sources here are open: British Library catalogue metadata,
DREAMSEA, Wikisource (CC BY-SA 4.0), Wikidata (CC0), and the KB
gazetteer. Sources that are not open are not here at all.

## Licence

MIT. See `LICENSE`.
