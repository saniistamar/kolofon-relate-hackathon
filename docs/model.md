# The model

Five datasets, one graph. A manuscript is a node. So is a text, a
name, a place, a collection, a language, a script. A relation is a
fact one dataset states about one node, or a sentence the catalogue
prints about it, read with the span left in.

The graph is `kolofon.rl`, a Relate store built by one streaming
`relate import`. Its schema — the labels, the relations, and what
each one may say — is declared here and earned note by note in
`docs/fields.md`.

## Nodes

| Label | Identity | Count of a kind |
| --- | --- | --- |
| Manuscript | the dataset's own identifier: a shelfmark, a msid, a scan name, a qid | 14,314 |
| Text | the title as printed; three spellings are three nodes | 48,078 |
| Name | a literal that prose or a column names; `kind` collects the roles seen | 3,990 |
| Place | the label as printed; gazetteer rows fold to one node per distinct label | 54,722 |
| Collection | the holder, as printed | 1,059 |
| Language | the language name as printed | 175 |
| Script | the script name as printed | 156 |

Counts are of the current build (`digest 555fc8006d64597b`); `mise run
build` refreshes them.

## Relations

| Relation | Says | Earned by |
| --- | --- | --- |
| `CITES` | a record cites another by shelfmark | the citation read; a shelfmark joins only when its record exists |
| `SAID_TO_BE` | a record calls this a copy, version or translation | the phrase, as printed, on the edge |
| `SAME_HAND` | the catalogue says: same scribe | the catalogue's word, never our inference |
| `CONTAINS` | a manuscript carries this text | DREAMSEA item slots, Wikisource leaves, Wikidata labels, the works read |
| `COPIED_BY` | who copied it | DREAMSEA `copyist`, the copying read |
| `COPIED_AT` | where it was copied | DREAMSEA `place_of_copying`, exact label |
| `SPONSORED_BY` | who paid for the copy | DREAMSEA `sponsor`; never merged with `COPIED_BY` |
| `AUTHORED_BY` | who wrote the work inside | DREAMSEA item authors, Wikidata P50 |
| `HELD_BY` | who keeps it now | collection columns |
| `LOCATED_AT` | where it sits | city, province, country |
| `ORIGINATED_IN` | where it came from | the Library's `place_of_origin` |
| `WRITTEN_IN` | its language | language columns |
| `IN_SCRIPT` | its script | script columns |
| `MENTIONS` | the prose names this | the mention block: every read party, person, place, stray shelfmark |

Every relation carries its evidence: `field`, `sentence`, `span_start`,
`span_end`, `confidence`, `origin`, `dataset`. Native rows carry the
column and the licence in the dataset; inferred rows carry the sentence
and the span.

## Origins

- `native` — the column said so.
- `inferred` — the model read said so, and the span proves it.
- `decided` — the build said so; every one cites its note in
  `docs/fields.md`.

The detailed meanings, the two traps, and the refusals are in
`docs/fields.md`. The laws they serve are in `docs/laws.md`.
