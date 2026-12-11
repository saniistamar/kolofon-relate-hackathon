# Fields: the register, and what each dataset means by what it says

Five datasets. No desk talks to another, so the same word can mean two
things. A relation is shared only when the meanings agree. This file
is the agreement: every column of every dataset, the relation it
earns, and the note that earns it. The emitters of layer 1
(`src/domain/native.ts`) declare the same register in code; a column
that earns no note earns no relation. The first build's column table,
`data/decisions/mapping.csv`, named the relations of v0 and is retired.

## The rules of the build

- Identity is the literal. A node's name is the value as printed. Two
  spellings are two nodes, and a string is one Name whoever writes it.
- A join past the literal must be published by a dataset itself: an
  exact, unique gazetteer label; the Wikisource scan's own file name;
  an identifier a record declares. Nothing else.
- `Anonymous`, and empty, `none`, `n/a`, `-`, mean not stated. No
  edge, no node.
- Dates travel as printed, on the relation or the property that
  carries them. No calendar conversion.
- A string the page prints and the store holds is compared by code
  points, never by what a terminal renders: a macron is not its ASCII
  neighbour.
- The divider of a list belongs to the dataset. The Library and
  Wikidata divide on a newline or a bar; DREAMSEA divides on a
  semicolon, and the comma divides as well in `item_N_language` and
  nowhere else. A property carries the cell as printed; a value that
  becomes a node is divided where the dataset marks a list.
- Native rows carry `origin: native` and their `field`; interpreted
  rows carry `origin: inferred` and their source and confidence;
  leads carry `heuristic` and `basis`.

## The notation of the identifiers

Each dataset writes its identifiers its own way, and the notation is
declared here — the resolution layer reads it, and the build checks
the declaration against the identifiers themselves. The notation is a
property of the dataset, not a value the code happens to know.

- **British Library.** 482 identifiers in `reference`. The collection
  words are their first words: `Add`, `Egerton`, `Harley`, `IO`,
  `Ind`, `MSS`, `Mss`, `Or`, `Sloane`. The prose may leave out the
  abbreviation `MS` or `MSS`, and the declared notation names `MS`
  for the Library alone. Dots and the width of spaces carry no
  letters: `Add. 12336` has the form of `Add MS 12336`. On this
  store the form writes 42 `FORMS_TO` leads, and the report lists
  21 refusals, each with its reason, in
  `data/resolution/report.json`.
- **DREAMSEA.** `msid`, numeric, as printed. The listing page's
  `ds_no` is the row locator of the record's second `READ_FROM`, not
  an identifier of its own.
- **Wikisource.** The scan's own file name: the index or leaf title
  after the namespace prefix and the page number
  (`Indéks:<scan>.pdf`, `Kaca:<scan>.pdf/<page>`). The join is
  published by Wikisource itself: a subpage belongs to its scan.
- **Wikidata.** The `qid` as printed. The inventory number `wd_P217`
  feeds `IDENTIFIED_BY` as well (item 49), printed as the owning
  library prints it; six equal an identifier of the Library, and two
  of the six are the parts d and e of one shelfmark.
- **KB gazetteer.** The `wikidata_id` is the identifier; the label
  rides `CALLED`. Labels are not unique — three rows say `Madura` —
  so an agent follows `CALLED` only when exactly one identifier
  answers the label (item 52).

## The British Library — `bl_record`

- **N-bl-collection** — the collection columns: `ancestor`,
  `ancestor_title`, `hierarchy`, `collection_area`,
  `project_collections`, `sets`. Each part earns `IN_COLLECTION` to a
  Name: the catalogue files the record under a named body. This is
  where the record is shelved, not where the manuscript sits.
- **N-bl-origin** — `place_of_origin`. Where the Library says the
  manuscript came from: `Java`, `Bali`, `Sumatra`, as printed. Earns
  `ORIGINATED_IN` to a Name (157).
- **N-bl-language** — `language` and `languages`. The language of the
  manuscript as the catalogue prints it, one part per line or bar.
  Each part earns `WRITTEN_IN` to a Name. Same meaning, two spellings
  of the column name.
- **N-bl-script** — `script`. Earns `IN_SCRIPT` to a Name.
- **N-bl-identity** — `reference`. The identifier: the Record's key
  and its `IDENTIFIED_BY` Name, by the Library's notation above.
- **N-bl-properties** — `title`, `date_range`, `start_date`,
  `end_date`, `era`, `extent`, `physical_characteristics`,
  `type_of_record`. Properties of the Record, as printed; `title`
  also earns `TITLED` to a Name, because a title is a Name like every
  other string (item 55).
- **N-bl-related** — `related_names`, `related_places`. The catalogue
  names a person, a body or a place that relates to the record (item
  32). Earns `RELATED_TO` to a Name. It is the catalogue's word, not
  ours: the column says "related", and nothing more.
- **N-bl-exhibited** — `exhibitions` (item 32). Earns `EXHIBITED_IN`
  to a Name.
- **N-bl-cited** — `publications_about_described_materials`, one
  citation per line. Each line earns `DESCRIBED_IN` to a Publication,
  the citation string as printed.

### The prose fields, and where they go

`custodial_history`, `source_of_acquisition` and `scope_and_content`
are prose. Layer 1 writes no relation from them beyond the mention
addresses; the readings live in layer 2, and each carries its source
and its confidence. The three reads are cached in `data/calls/`; the
notes below are what each field means, which is what the read is
told.

- **N-read-custody** — `custodial_history`, read per sentence. One
  sentence, one transfer. The read gives the verb as printed, the
  party it came from, the party it went to, the date and the place.
  Each reading is an `INTERPRETED_AS` on the mention it names:
  `from_party`, `to_party`, `verb`, `date_as_written`, `place`.
- **N-read-acquisition** — `source_of_acquisition`, read per record.
  How the Library got it; the read takes the last transfer stated.
  Same terms as custody. The 1842 purchase lives here.
- **N-read-content** — `scope_and_content`, read per record. What the
  record says the manuscript holds. The read names places, persons,
  works, cited shelfmarks, the copying date and place and copyist,
  versions, the defect note, and the same-scribe phrase — each as a
  term on a mention, never as a relation between records. A cited
  shelfmark reaches a record only through the store: by the literal,
  or by its form under the Library's notation.

### Refused

- **N-bl-field** — `bl_field` mirrors the columns of `bl_record` at
  field grain. The record is the carrier; the mirror adds no meaning.
  No relation is earned. It stands in layer 0 through the manifest.

## DREAMSEA — `dreamsea_detail`

- **N-ds-identity** — `msid`. The identifier: the Record's key and
  its `IDENTIFIED_BY` Name, and the row locator of the first
  `READ_FROM`. The listing's `ds_no` is the locator of the second.
- **N-ds-copyist** — `copyist`. Who wrote the manuscript, as the page
  prints it. Earns `COPIED_BY` to a Name (2,270). `Anonymous` means
  not stated: no edge.
- **N-ds-sponsor** — `sponsor` (trap). Who paid for or commissioned
  the copy. A sponsor is not a copyist. Earns `SPONSORED_BY`, never
  `COPIED_BY`, even when the page fills both columns with one name
  (3,000 edges stay apart from 2,270).
- **N-ds-copying-place** — `place_of_copying`. Where the page says
  the copying happened. Earns `COPIED_AT` to a Name (3,630).
  `Anonymous` means not stated.
- **N-ds-collection** — `name_of_collection`. Who keeps the
  manuscript now. Earns `HELD_BY` to a Name. Values naming a private
  collector were emptied by the hand-off gate (kolofon/001 D6, R13);
  an empty value makes no edge.
- **N-ds-institution** — `institution`. The holding institution of
  the programme, `HMML; DREAMSEA` on every row. It says who keeps the
  photographs' originals, not where the manuscript is; it is a second
  `HELD_BY` edge, and both stay.
- **N-ds-city** — `city_province`, and `country`. Where the
  manuscript sits, as the page prints it. Each earns `LOCATED_IN` to
  a Name, with `level` naming the grain.
- **N-ds-script** — `script`. Earns `IN_SCRIPT` to a Name.
- **N-ds-subject** — `subject_matter` (item 32). The dataset files
  the record under a subject. Earns `HAS_SUBJECT` to a Name (9,101).
- **N-ds-item-title** — `item_N_title_in_english_script`,
  `…_native_script`, `…_roman_script`. The Nth work's title, in three
  spellings. The literal is the identity, so three spellings are
  three Names, and each earns `CONTAINS` with `slot` and
  `script_as_written` on the relation (24,527). Which works are in
  three or more datasets is a query that answers it honestly,
  without a merge.
- **N-ds-item-language** — `item_N_language`. The language of the
  Nth work. Earns `WRITTEN_IN` with `slot`. The comma divides here,
  and nowhere else (item 36): a script cell with a comma stays one
  value.
- **N-ds-item-author** — `item_N_author`. The author of the Nth work.
  Earns `AUTHORED_BY` with `slot` (2,181). `Anonymous` means not
  stated.
- **N-ds-colophon** — `colophon`. The text as written becomes a
  Colophon node, and earns `HAS_COLOPHON` (4,112). The colophon read
  — 2,485 states under `schema-colophon.toml`, over the colophons
  that hold Latin letters — reads the fields `signature`, `checker`
  and `act_of_copying`, and every value that came back entered layer
  2 with its source and its confidence. The colophon text itself is
  quoted, never rewritten.
- **N-ds-citation** — `catalog_reference` (item 35). A value that
  holds a four-digit year is a citation and earns `DESCRIBED_IN` to a
  Publication (1,044 over both datasets); the rest is a property of
  the Record.
- **N-ds-dates** — `copying_date_in_gregorian` and
  `copying_date_in_native_date`, as properties `copied_on_gregorian`
  and `copied_on_native`; `begin_year_date` and `end_year_date` as
  `date_begin` and `date_end`. Two calendars, as the page prints
  them; neither converts.
- **N-ds-physical** — `writing_support`, `number_of_pages`,
  `manuscript_condition`, `illumination`, `illustration`,
  `rubrication`, `watermark`, `binding`, `manuscript_cover`,
  `countermark`, the dimension columns, `current_status`,
  `dreamsea_project_no`, `shelfmark`. Properties of the Record, as
  printed.

### `dreamsea_listing`

The listing page repeats the detail page's truth. Its `city`,
`country` and `collection` columns earn nothing, so no record gets
the same edge twice; its `ds_no` is the row locator of the record's
second `READ_FROM`.

## The Wikisource — `wikisource_index`, `wikisource_leaf`

- **N-ws-index** — the `Indéks:` page of a scanned volume. The
  `title` is the scan's identity: the Record's key and its
  `IDENTIFIED_BY` Name, by the notation above.
- **N-ws-trusted** — `param_title`, and with it `param_year`,
  `param_publisher`, `param_source`, `param_address`. The parameters
  ride only on a trusted page: the title fits the scan (item 33,
  taken verbatim, which trusts 940 pages). Otherwise the Record
  stands with no properties from the index. `param_title` earns
  `TITLED` to a Name. The corrected index was not reached, so the
  parameters stay unsound on the pages item 33 rules out; the
  trusted-page rule keeps them off the records it does not trust.
- **N-ws-leaf** — `wikisource_leaf.title`. One scanned page. It
  becomes a Page node and earns `HAS_PAGE` from its volume (29,945);
  `quality_level`, `revision_timestamp` and `text_bytes` are
  properties of the Page. Quality 4 is what Wikisource calls
  validated; the count of validated leaves is a query, not a
  property.
- **N-ws-join** — how a leaf finds its volume. The leaf title's scan
  name joins leaf to volume, published by Wikisource itself. A scan
  with pages and no index row is a Record traced by its pages (item
  8).
- **Refused** — `param_image` was emptied by the hand-off gate;
  `proofread_user` names people who are not part of the manuscripts'
  story, and no relation is earned.

## Wikidata — `wikidata_palmleaf`

- **N-wd-title** — `qid`. The item's identity: the Record's key and
  its `IDENTIFIED_BY` Name. `label_en`, `wd_P1476` and `aliases_en`
  earn `TITLED` to a Name each, so a title can meet the same title
  from another dataset. `description_en` and the item's own facts
  (`wd_P31`, `wd_P2043`, `wd_P1104`, `wd_P577`, `wd_P571`) are
  properties.
- **N-wd-identifier** — `wd_P217` (item 49). The inventory number
  feeds `IDENTIFIED_BY`, printed as the owning library prints it. Six
  equal an identifier of the Library: the first place where a record
  of one dataset and a record of another are one manuscript by
  nothing but the string.
- **N-wd-columns** — `wd_P195` earns `HELD_BY`, `wd_P276` earns
  `LOCATED_IN`, `wd_P131` earns `LOCATED_IN` with `level: district`,
  `wd_P17` earns `LOCATED_IN` with `level: country`, `wd_P407` earns
  `WRITTEN_IN`, `wd_P50` earns `AUTHORED_BY`. The columns carry qids,
  and the qid string is the Name literal: the store holds no
  qid-to-label join that the table does not publish, and a qid is a
  literal like any other.

### The fetched tables — `wikidata_labels`, `wikidata_javanese`

Two tables the stretch fetched join layer 0, each with its licence
and its date in `MANIFEST.json`: `wikidata_labels.csv` — 74 rows,
the labels of the Wikidata identifiers the store had held unnamed —
and `wikidata_javanese.csv` — the Wikidata item of Javanese, the
language the reads had called a place eleven times. Both are CC0,
dated 2026-12-11, and both stand in layer 0 through the manifest;
what layer 1 projects from them, the emitters declare.

## The KB gazetteer — `kb_place`, `kb_organisation`

- **N-kb-place** — each row of `kb_place` gives two Names and one
  relation: the identifier (`wikidata_id`) and the label
  (`label`), joined by `CALLED` with `table` and `row` on it. Labels
  are not unique, so the store keeps every row as printed and the
  ambiguity stays visible; nothing folds until the resolution layer,
  and nothing resolves past a label that one identifier answers.
- **N-kb-org** — `kb_organisation` is not projected (R20). Its Table
  node stands in layer 0, its rows wait in the committed table, and
  the table is projected when a question needs it.

## The traps, once more

1. `sponsor` against `copyist`: two meanings, two relations, even
   when the page fills both with one name.
2. A qid is a literal, not a join: the Wikidata columns carry qids,
   and the store names nodes by them until a dataset publishes the
   label.
3. A gazetteer label is not a place: villages share names, and 15,933
   of 54,361 labels answer to several identifiers. `CALLED` is the
   dataset's own word; the resolution layer rules when an agent may
   follow it.
4. A title is a Name: `Text` is gone, and every string the model
   holds is a Name (item 55).
5. A macron is not its ASCII neighbour: compare code points, never
   what the screen shows (R21).
