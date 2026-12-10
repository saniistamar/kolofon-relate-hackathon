# Kolofon

Five open datasets about Nusantara manuscripts. One graph. An agent can
search it and follow it, and every fact it finds carries the sentence
it was read from.

The datasets describe the same manuscripts from different desks. The
British Library catalogued them. DREAMSEA photographed them. Wikisource
proofreads them. Wikidata knows the places. The KB gazetteer knows the
names. No desk talks to another. Kolofon makes them talk, and it keeps
the receipts when they do.

## The model

A manuscript is a node. So is a text, a name, a place, a collection, a
language, a script. A relation is a fact one dataset states about one
node: copied here, written in that, kept by them, given to him.

Prose becomes a relation one way only: as a verbatim span of the text
it was read from. If the value is not in the text, there is no
relation. Evidence rides on the relation itself — which field, which
span, which sentence, how confident, and who said it first.

Three origins: `native`, a dataset column said so; `inferred`, a model
read said so and the span proves it; `decided`, we said so, in the
open, in `data/decisions/`.

Identity is the literal. Two spellings are two people. No merges, no
guesses, no resolution. Boring on purpose. Boring survives.

The model is declared once, in `ontology.yaml`, in the shape the
engine itself stores. The store applies it as its graph type, so the
graph knows its own labels, its own relation types and the type of
every property — 163 constraints say so.

## The vault

`kolofon.rl` is the vault: a Relate store, built by one streaming
`relate import` from the projected rows, committed here. 122,487
nodes, 121,290 relations, 3.7 MB.

    relate query "MATCH (m:Manuscript)-[r]->(x) RETURN m.name, type(r) LIMIT 5" --database kolofon.rl --read-only

A node's name is the literal as printed — a shelfmark, a title, a
place — and every relation carries its evidence: which field, which
sentence, which span, how confident, who said it first.

## The commands

    mise run build       # rebuild the vault from data/, offline
    mise run check       # the ten laws; exit 0 when they hold
    mise run digest      # hash every row; prints how many it hashed
    mise run query       # the twenty-three questions, and their answers
    mise run blocks      # the eight story blocks and their anchors
    mise run diorama     # write diorama.html
    mise run read        # model reads of the prose; needs OPENROUTER_API_KEY

A clean clone rebuilds everything with no network and no key. The
inputs are committed: the normalized tables and the read cache. `read`
is the only step that talks to a model, and it stops without the key.

## The diorama

`diorama.html` is one file and the vault's explorer: the Relate engine
and the store's rows travel inside it, and the page answers every
gesture with a query to that engine. Search any node, select nodes to
hold one hop from each on the desk, narrow the desk with the lens,
read the sentence and span on every relation, and find the shortest
path between two nodes with each hop's evidence. Nothing selected, the desk is empty
and says what to do. Open it straight from
a downloaded zip — no server, no install. Every number on it is an
answer the engine gave, and the budgets are stated in words.

## The data

| Path | What it is |
| --- | --- |
| `data/normalized/` | the ten tables, one per source view, plus `MANIFEST.json` |
| `data/calls/` | the cache of model reads; the record of what was read and what came back |
| `data/decisions/` | column-to-relation mappings, with the note that earns each one |
| `ontology.yaml` | the declared model |
| `kolofon.rl` | the vault |
| `queries/` | the questions, their results, and the lint |
| `analysis/` | the story blocks and their anchors |
| `diorama.html` | the vault's explorer, in one file |
| `src/` | the pipeline, in TypeScript on Effect |

## Licences

Every table names its licence in `data/normalized/MANIFEST.json`. The
five sources here are open: British Library catalogue metadata,
DREAMSEA, Wikisource (CC BY-SA 4.0), Wikidata (CC0), and the KB
gazetteer. Sources that are not open are not here at all.

## Licence

MIT. See `LICENSE`.
