# Kolofon

A discovery graph across five open archives of Nusantara manuscripts. 
Start with a name and follow traceable threads from Balinese palm leaves to London shelves.

The datasets describe the same manuscripts from different desks. 
- The British Library catalogued them. 
- DREAMSEA photographed them. 
- Wikisource proofreads them. 
- Wikidata knows the items. 
- The KB gazetteer knows the names.

Kolofon projects them into one store, one world, layer by layer.

## Inspiration

We were inspired by [Six Degrees of Francis Bacon](http://www.sixdegreesoffrancisbacon.com/) among other public works in Digital Humanities.

We were inspired by the incredible humans at the [Mahima community](https://www.instagram.com/komunitas_mahima/) for their unwavering love of and contribution to the arts and cultural heritage.

We were inspired by the legendary designs at [pudding.cool](https://pudding.cool/) and how they tell stories with data.

Finally, we were inspired by our own previous work with digital humanities graphs and CIDOC-CRM, where we learned that truly effective graphs are focused on the world they describe, and honest about what they claim to be true.

## How we built it

### Building the Graph
1. Source datasets are preprocessed from raw downloads into a normalized tabular form. 
2. Some datasets are enriched: mentions and names are extracted from free-text sentences. We used Cloudflare's [Clairic model](https://blog.cloudflare.com/clairic-extraction-model/) to do so.
3. Datasets are projected onto the graph following a fixed schema (ontology).
4. Post-processing on the resulting graph structure with heuristic algorithms to generate leads for connections.

### Surfaces on the Graph
- **The store (Relate)**: deterministic offline builds into one .rl file.
- **The article: of Courts and Collectors**: an interactive essay + walkthrough of the graph's best bits.
- **The explorer**: a zero-backend browser graph explorer powered by @relate/relate-wasm, so anyone can search nodes, and hop edges.
- **Agent-ready**: ships minimal skills beside the store so an AI agent cloning the repo can immediately navigate the ontology and pull threads with source receipts.

## Setup and run

You need [mise](https://mise.jdx.dev) and git. Mise pins everything
else: Node 22.23.4, pnpm 12.23.0 and the relate 1.6.0 engine. No API
key. The install reaches the network once; every build after it is
offline.

    git clone https://github.com/saniistamar/kolofon-relate-hackathon.git
    cd kolofon-relate-hackathon
    mise run setup     # install the pinned tools and the packages
    mise run build     # compile, then rebuild kolofon.rl from committed inputs
    mise run check     # the twelve laws; prints CHECK PASSED and exits 0

The first result is `mise run check`: every law holds over the store.
To ask the store a question, run `mise run query -- Q01-citations.cypher`;
it answers in 69 rows. To read the article, `mise run dev` serves it at
http://localhost:4319.

## Where the data lives

The persistent store is `kolofon.rl` at the repository root: 241,104
nodes and 362,061 relations over 9 labels and 30 relation types.
`mise run build` rebuilds it offline, and two builds give one digest.

Everything the build reads is committed beside it:

| Path | What it is |
| --- | --- |
| `kolofon.rl` | the store |
| `data/normalized/` | the twelve source tables, with `MANIFEST.json` |
| `data/calls/` | the read caches: what the model read and what came back |
| `data/decisions/verdicts.csv` | the ledger of verdicts |
| `data/resolution/report.json` | per heuristic: what it resolved, what it refused, and why |
| `ontology.yaml` | the declared model |
| `explorer/public/kolofon-store.json.gz` | the store's rows, compressed beside the explorer page |

The code is in `src/`, the two pages in `article/` and `explorer/`, and
the contracts — the laws, the pipeline, the layers, the article — in
`docs/`.

## Challenges we ran into

Designing a good-enough ontology required several iterations and deep reading of the source dataset. Eventually, we arrived at a layered approach and built it ground-up.

It was tough to get the article website to a point where we felt proud showing it, balancing editorial storytelling with honest graph query results.

## Accomplishments that we're proud of

That we have the opportunity to share with you this story and a slice of our rich, interconnected cultural history :D

## What we learned

**Names are powerful and graphs should be honest.** Keeping literal strings intact and drawing explicit leads made the graph far easier to audit, debug, and trust than a canonical-entity pipeline.

**Storytelling and exploration want different engines**. Baking Cypher results at build time kept the article fast and rock-solid, while we could still run a full WASM for the explorer.

## What's next for Kolofon

Focusing on the non-technical aspects:
- Partnering with local manuscript communities and scholars to bring more open datasets into the graph
- Improved communication and public documentation
- More storytelling!


## Licences

Every table names its licence in `data/normalized/MANIFEST.json`. The
five sources here are open: British Library catalogue metadata (CC0
1.0), DREAMSEA (CC BY-NC 4.0), Balinese Wikisource (CC BY-SA 4.0),
Wikidata (CC0 1.0), and the KB gazetteer (CC BY 4.0). Sources that are
not open are not here at all. The page builds only from the public
tables and the store, never from a withheld list.

## Licence

MIT. See `LICENSE`.
