# AGENTS.md

Kolofon turns five open manuscript datasets into one Relate vault.
Prose is read into relations only as verbatim spans. This file tells
you the laws; `docs/` tells you the why.

## Laws

1. Identity is the literal. Two spellings are two nodes. The only joins
   past the literal are the ones a dataset publishes: an exact
   gazetteer label, a shared shelfmark.
2. A read is a span, or it is nothing. A read may fill a gap; it may
   add no fact the record does not carry.
3. Evidence rides on the relation: field, span, sentence, confidence,
   origin.
4. Origins are `native`, `inferred`, `decided`.
5. A shared relation is earned. A column joins it only with a written
   note on what its dataset means by it. Meanings differ, relations
   stay apart.
6. No merges. No place assignment past the exact label.

## Commands

    mise run build   # rebuild graph/ from data/
    mise run check   # the laws; exit 0 when they hold
    mise run query -- queries/Q01-gifts.cypher
    mise run read    # needs OPENROUTER_API_KEY; stops without it

## Where things live

- `data/normalized/` — the committed tables. `MANIFEST.json` names each
  one's row count, hash and licence.
- `data/calls/` — the read cache. It is the record; never hand-edit it.
- `data/decisions/mapping.csv` — column to relation, with the earning
  note. `docs/fields.md` holds the full notes.
- `kolofon.rl` — the vault: the committed Relate store. A node's name
  is the literal as printed; every relation carries its evidence.
- `data/store-manifest.json` — what the store must hold; `mise run
  check` makes it prove that.

## House rules

- Standard library only. No dependencies to install.
- Rebuilds are deterministic: two builds, same bytes.
- Nothing secret here: no key, no token, no closed-source material.
  The key stays in the environment, or the read does not happen.
- Dates are spans as printed. No calendar conversion.
