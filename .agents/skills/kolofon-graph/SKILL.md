---
name: kolofon-graph
description: Crash course on the Kolofon graph ontology in `kolofon.rl`. Use when exploring Kolofon's manuscript graph, understanding how its four layers connect records and literal names, or following a name, place, or shelfmark across datasets into archival threads. Hand off Relate CLI and Cypher mechanics to the `relate` skill.
---

# Kolofon graph

Explore `kolofon.rl` as a four-layer graph of literal strings. Open `kolofon.rl` with `--read-only`.

## Handoff and pointers

- **Running queries and Cypher syntax:** load `.agents/skills/relate/SKILL.md`.
- **Full schema (9 labels, 30 relations):** run `CALL db.ontology.get()` or read `docs/model.md`.
- **Resolution heuristics and refusals:** read `docs/layers.md`.
- **Working query patterns:** read `queries/` (especially `N04`, `N07`, `N15`, `N16`).

## Ontology crash course

Identity is the literal string. Every string is one `Name` node shared across datasets. There are no `Person`, `Place`, `Work`, or `Manuscript` labels, and nothing merges.

| Layer | Pattern | What it carries |
| --- | --- | --- |
| 0 — raw | `(Record\|Page)-[:READ_FROM {row}]->(Table {file})-[:TABLE_OF]->(Dataset)` | Provenance to the five datasets (`british-library`, `dreamsea`, `wikisource`, `wikidata`, `kb`). |
| 1 — structure | `(Record)-[:TITLED\|CONTAINS\|LOCATED_IN\|COPIED_AT\|IDENTIFIED_BY\|DESCRIBED_IN\|...]->(Name\|Colophon\|Publication)`; `(Name)-[:CALLED]->(Name)` | Direct columns (`origin`, `field`), plus KB gazetteer `CALLED` (QID `Name` → label `Name`). |
| 2 — readings | `(Record)-[:MENTIONS]->(Mention {field, start, end})-[:HAS_STRING]->(Name)` and `(Mention)-[:INTERPRETED_AS {source, confidence}]->(Term)` | Attributed spans from prose (`places`, `persons`, `from_party`, `date_as_written`, `glossed`, `gloss`, `cited_shelfmarks`, …). |
| Resolution | `(Name)-[:FOLDS_TO\|VARIANT_OF\|GLOSS_OF\|FORMS_TO]->(Name)`, `(Name)-[:USED_AS]->(Term)` | Non-merging leads carrying `heuristic` and `basis`. |

### Rules that prevent silent misses

- **Traverse resolution leads undirected** (`-[:FOLDS_TO|VARIANT_OF|GLOSS_OF|FORMS_TO]-`).
  - Lead direction follows heuristic rules, not modern spelling (`Sumenep -[:FOLDS_TO]-> Sumĕnĕp`; `Madura -[:GLOSS_OF]-> Sumeneb`).
- **Seed with `toLower(n.name) CONTAINS $q`, not exact `=`.**
  - Compound strings stay literal (`Sumenep (Jawa Timur)` holds 59 DREAMSEA records; `Pangeran Suta Adiningrat of Madura` is a separate `Name` from `Madura`).
- **Stop at ambiguous KB labels.**
  - A `CALLED` label resolves to an identifier only when one QID reaches it (`Sumenep` has 1; `Madura` has 4).
- **Read full prose receipts from `data/normalized/`, not `Record`.**
  - Only `Record.description` and `Colophon.text_as_written` sit in the graph.
  - British Library prose (`scope_and_content`, `custodial_history`, `source_of_acquisition`) lives in `data/normalized/<Table.file>` at row `READ_FROM.row`, sliced by `Mention.(field, start, end)`.

## Pulling a thread

1. **Seed on `Name`:** match `toLower(n.name) CONTAINS $q` and group incident `(n)-[r]-(m)` by `type(r)` and `labels(m)[0]`.
2. **Expand the name family:** walk `[:FOLDS_TO|VARIANT_OF|GLOSS_OF|FORMS_TO*1..2]` undirected from your seed `Name`s, and inspect incoming `CALLED` QIDs.
3. **Land on `Record`s:** follow layer-1 relations and `<-[:HAS_STRING]-(:Mention)<-[:MENTIONS]-(r:Record)` to see which `Dataset`s speak, plus each record's `IDENTIFIED_BY`, `TITLED`, `CONTAINS`, and `DESCRIBED_IN`.
4. **Pivot through co-mentions:** on high-signal records, list all `(r)-[:MENTIONS]->(m)-[:HAS_STRING]->(s)` with `m -[:INTERPRETED_AS]->(t:Term)` to jump to linked places, people, dates, glosses, and `cited_shelfmarks` (`FORMS_TO` → `IDENTIFIED_BY`).
5. **Verify the receipt:** follow `(r)-[rf:READ_FROM]->(t:Table)` and slice `data/normalized/<t.file>` at `(rf.row, m.field, m.start..m.end)` before stating a claim.

## Worked trace: `"Madura"` to Sumenep and London

1. **Seed `"Madura"`:** hits `GLOSS_OF` → `"Sumeneb"`, `VARIANT_OF` ← `"Mandura"`, `COPIED_AT` ← `dreamsea:4601`, 4 ambiguous KB QIDs via `CALLED`, and 6 British Library records via `MENTIONS` — including `british-library:MSS Jav 31` (*Sajarah Sumĕnĕp*) and `british-library:Or 14858` (*Malay letter from Pangeran of Sumenep to Captain James Clark, 1815*).
2. **Pivot on `MSS Jav 31`:** co-mentions surface `"Sumanap"` (`glossed`) + `"Sumĕnĕp"` (`gloss`), `"son of the Panembahan of Sumenep"` (`custodial_history`), and `"Mackenzie Collection"` / `"1823"` (`source_of_acquisition`), while `DESCRIBED_IN` cites the Mackenzie Collection handlist at the India Office Library, London.
3. **Expand `"Sumĕnĕp"` undirected:** `"Sumanap"` ← `GLOSS_OF` ← `"Sumĕnĕp"` ← `FOLDS_TO` ← `"Sumenep"` (plus `"Samanap"` ← `GLOSS_OF` ← `"Sumĕnĕp"`), and `"Sumenep"` resolves uniquely to `Q11773508` via `CALLED`.
4. **Follow the family across datasets:**
   - British Library mentions land on `british-library:Add MS 12321` and `british-library:Add MS 12336` — both acquired `"Purchased"` / `"John Crawfurd"` / `"1842"` and linked via `cited_shelfmarks` (`"Add. 12336"` → `FORMS_TO` → `"Add MS 12336"` ← `IDENTIFIED_BY` ← `british-library:Add MS 12336`).
   - DREAMSEA `LOCATED_IN` with `CONTAINS "sumenep"` lands on `"Sumenep (Jawa Timur)"` (59 manuscripts still kept there today).
5. **Quote the receipt:** `british-library:MSS Jav 31` `READ_FROM` gives `bl_record.csv`, row `MSS Jav 31`; slice `scope_and_content` and `custodial_history` in `data/normalized/bl_record.csv` to quote the archive's own words.
