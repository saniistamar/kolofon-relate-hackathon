# Fields: what each dataset means by what it says

Five datasets. No desk talks to another, so the same word can mean two
things. A relation is shared only when the meanings agree (kolofon/001
D4). This file is the agreement. `data/decisions/mapping.csv` points
each column at one note here, by id. No mapped column is without a
note.

## The rules of the build

- Identity is the literal. A node's name is the value as printed. Two
  spellings are two nodes.
- A join past the literal must be published by a dataset itself: the
  gazetteer's exact label, the Wikisource scan's own file name, a
  shared shelfmark. Nothing else.
- `Anonymous` and empty mean not stated. No edge is made from them.
- Dates travel as printed, on the edge that carries them. No calendar
  conversion.
- The vault names nodes by the filename spelling of the literal:
  filesystem-illegal characters become `_`, the rest is the literal
  as printed. Where the two differ, the printed form rides as the
  `as_printed` property (kolofon/001 R17).
- Native rows carry `origin: native`; model reads carry
  `origin: inferred`; build rules carry `origin: decided` and cite
  their note here.

## Notes

### N-bl-collection — `bl_record.collection_area`

The British Library divides its catalogue into administrative areas:
`Oriental Manuscripts`, `Western Manuscripts`, `India Office Records
and Private Papers`. This is where the record is shelved, not where
the manuscript sits. It earns `held_by` to a Collection, because that
is what the column says: the holding body.

### N-bl-origin — `bl_record.place_of_origin`

Where the Library says the manuscript came from: `Java`, `Bali`,
`Sumatra`. Large names, as printed. It earns `originated_in` to a
Place. The label joins the gazetteer only on an exact, unique match.

### N-bl-language — `bl_record.language`, `bl_record.languages`

The language of the manuscript as the catalogue prints it. `language`
separates values with newlines; `languages` separates them with `|`.
Both split, and each part earns `written_in` to a Language. Same
meaning, two spellings of the column name.

### N-bl-script — `bl_record.script`

The script the manuscript is written in. Earns `in_script` to a
Script.

### N-bl-field — `bl_field` (refused as a whole)

`bl_field` mirrors the columns of `bl_record` at field grain. The
record is the carrier; the mirror adds no meaning. No relation is
earned. It stays in `data/normalized/` as committed input.

### N-read-custody — `custodial_history`, read per sentence

One sentence, one transfer. The read gives the verb as printed, the
party it came from, the party it went to, the date and the place, all
as printed. Each party earns a `mentions` edge to a Name: role
`transfer_from` or `transfer_to`, with the verb, the date and the
place as properties of the edge. The sentence and its span ride the
edge too. The catalogue's own words are the relations; DREAMSEA has no
custody column, so this is the catalogue speaking, not a shared
relation.

### N-read-acquisition — `source_of_acquisition`, read per record

How the Library got it. Same fields, same edges as N-read-custody,
role `transfer_from` and `transfer_to`, verb as printed. The 1842
purchase lives here, one transfer per record; the read is told to take
the last transfer stated.

### N-read-content — `scope_and_content`, read per record

What the record says the manuscript holds. The fields split by the
relation they earn:

- `cited_shelfmarks` → `cites` to the Manuscript named by that
  shelfmark. A shelfmark joins only when its own record exists in the
  catalogue; otherwise it is a mention of kind `shelfmark` (Q21 keeps
  the difference).
- `works` → `contains` to a Text, name as printed.
- `versions` → `said_to_be` to a Text, with the phrase as printed as
  the type. "A paper copy of Add MS 12277" is a fact about the copy;
  the phrase stays whole.
- `same_scribe_with` → `same_hand` to the Manuscript named. The
  catalogue's word, not our inference: the edge exists only where the
  text says same hand or same scribe.
- `copied_by` → `copied_by` to a Name, role `copyist`. DREAMSEA has
  the same relation for its own records; the meaning agrees (who
  copied it), so the relation is shared.
- `copied_place` → `mentions` of kind `place` with the date, if any,
  as printed.
- `copied_date_as_written` → property on the `copied_by` edge, as
  printed.
- `places`, `persons` → `mentions` of kind `place` and `person`.
- `defect_note` → property `defect` on the record's `cites` edges
  (Q3).

### N-ds-copyist — `dreamsea_detail.copyist`

Who wrote the manuscript, as the DREAMSEA page prints it. Earns
`copied_by` to a Name, role `copyist`. `Anonymous` means not stated:
no edge.

### N-ds-sponsor — `dreamsea_detail.sponsor` (trap)

Who paid for or commissioned the copy. A sponsor is not a copyist.
The page sometimes carries the same person in both columns — the same
name fills two roles, and the two relations stay apart
(kolofon/001 D4). Earns `sponsored_by`, never `copied_by`.

### N-ds-copying-place — `dreamsea_detail.place_of_copying`

Where the page says the copying happened. Earns `copied_at` to a
Place, label as printed. `Anonymous` means not stated: no edge. The
label joins the gazetteer only on an exact, unique match (R-decided:
kb_place labels are not unique; a label held by two gazetteer rows
joins nothing).

### N-ds-dates — `copying_date_in_gregorian`, `copying_date_in_native_date`

Two calendars, as the page prints them (Q17). Neither converts. Both
ride as `date_gregorian` and `date_native` on the `copied_by` and
`copied_at` edges. `Anonymous` means not stated.

### N-ds-collection — `dreamsea_detail.name_of_collection`

Who keeps the manuscript now. Earns `held_by` to a Collection, name
as printed. Values naming a private collector were emptied by the
hand-off gate (kolofon/001 D6, R13); an empty value makes no edge.

### N-ds-institution — `dreamsea_detail.institution`

The holding institution of the DREAMSEA programme: `HMML; DREAMSEA`
on every row. Earns `held_by` to the Collection of that name. It says
who keeps the photographs' originals, not where the manuscript is; it
is a second `held_by` edge, and both stay.

### N-ds-city — `dreamsea_detail.city_province`, `dreamsea_listing.city`

The city or province where the manuscript sits, as the page prints
it: `Makassar (Sulawesi Selatan)`. Earns `located_at` to a Place.
`dreamsea_listing.city` repeats the same truth from the listing page;
the detail column is the carrier and the listing column is refused,
so no manuscript gets the edge twice.

### N-ds-country — `dreamsea_detail.country`

The country where the manuscript sits. Earns `located_at` to a Place.
The listing's `country` column repeats it; refused, same reason as
N-ds-city.

### N-ds-script — `dreamsea_detail.script`

The script of the manuscript. Earns `in_script` to a Script.

### N-ds-item-author — `dreamsea_detail.item_N_author`

The author of the Nth work inside the manuscript. Earns `authored_by`
to a Name, role `author`, with the item number on the edge. The slot
number is the page's own ordering.

### N-ds-item-title — `dreamsea_detail.item_N_title_in_*_script`

The Nth work's title, in three spellings: English, native, roman. The
literal is the identity, so three spellings are three Text nodes, and
each earns `contains` with `item_no` and `script_variant` on the
edge. Q8 asks which works are in three or more datasets; the three
variants of one title answer it honestly, without a merge.

### N-ds-item-language — `dreamsea_detail.item_N_language`

The language of the Nth work. Earns `written_in` to a Language, with
the item number on the edge.

### N-ds-refused — the columns the build declines

`colophon` and `description_of_manuscript_content` are free prose;
reading them needs a model pass over 8,791 records, which is out of
scope for this build. `subject_matter` answers no question in the
set. The physical description columns (`binding`, `watermark`,
dimensions and the rest) answer no question. They stay in the
committed table, unmapped.

### N-ws-index — `wikisource_index`

The `Indéks:` page of a scanned volume. The scan's own file name is
the volume's identity on Wikisource; the Manuscript node takes it
(`N-ws-join`). `param_year`, `param_publisher`, `param_source`,
`param_address` ride as properties, as printed. `param_image` was
emptied by the hand-off gate.

### N-ws-join — how a leaf finds its volume

A leaf's title is `Kaca:<scan>.pdf/<page>`; its volume's index is
`Indéks:<scan>.pdf`. The namespace prefix and the page number come
off; the scan name that remains joins leaf to volume. The join is
published by Wikisource itself: a subpage belongs to its scan. 29,944
of 29,945 leaves join this way; the one that does not — a scan with
no index page — becomes a Manuscript from its leaves alone, with no
index properties.

### N-ws-leaf — `wikisource_leaf.title`, `wikisource_leaf.quality_level`

A leaf is one scanned page of a volume. It earns `contains` from its
volume, to a Text named by the full leaf title, with `quality_level`
on the edge. Quality 4 is what Wikisource calls validated; the count
of validated leaves is a query, not a property (B8).

### N-wd-title — `wikidata_palmleaf.label_en`

The item's own label: the manuscript's name in Wikidata. Earns
`contains` to a Text, so a title can meet the same title from another
dataset (Q8). The item itself becomes a Manuscript named by its qid.

### N-wd-p276 — `wikidata_palmleaf.wd_P276` (trap, refused)

P276 is *location*: where the item is said to sit. A place of copying
it is not, and `copied_at` is the only place-of-copying relation. The
column also carries bare qids, and this table holds no qid-to-label
join. Refused: the meaning differs and the join would go past the
literal.

### N-wd-refused — the other P columns

`wd_P17`, `wd_P131`, `wd_P407` and the rest carry qids without
labels in this table. A qid is not a literal we can name a node by
here. Refused until a label table exists; the properties stay on the
committed Wikidata rows.

### N-kb-place — `kb_place`

The gazetteer: a label, a uri, a wikidata id, per place. Each row
becomes a Place node named by its label. Labels are not unique —
three rows say `Madura` — so a node keeps every matching row's ids,
semicolon-joined, and the ambiguity stays visible. A dataset place
label joins a gazetteer node only on an exact match against a label
that is unique in the gazetteer (kolofon/001 D4: no place assignment
past the exact label).

### N-kb-org — `kb_organisation`

The gazetteer's organisations: libraries, museums, archives. Each row
becomes a Collection node named by its label, ids kept as above.
They exist for exact-label joins; no `held_by` edge is invented from
them.

## The traps, once more

1. `sponsor` against `copyist`: two meanings, two relations, even
   when the page fills both with one name (N-ds-copyist,
   N-ds-sponsor).
2. Wikidata's location against a place of copying: refused, with the
   reason (N-wd-p276).
