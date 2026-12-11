# The model

Generated from `ontology.yaml` by `kolofon model`; `mise run build`
rewrites it. Do not edit by hand.

The graph is `kolofon.rl`, a Relate store. The build installs this
document as the store's graph type: it opens the store once for
writing, runs `db.ontology.set`, applies it with `db.ontology.apply()`,
and the checkpoint carries both. What a node or a relation may say is
declared there, and earned note by note in `docs/fields.md`.

## Nodes

| Label | Count of a kind | Properties |
| --- | --- | --- |
| Colophon | 4,112 | `name`, `text_as_written` |
| Dataset | 5 | `licence`, `name` |
| Mention | 7,966 | `end`, `field`, `name`, `start` |
| Name | 182,276 | `name` |
| Page | 29,945 | `level`, `name`, `revised_at`, `text_bytes` |
| Publication | 448 | `name` |
| Record | 14,370 | `address`, `binding`, `catalog_reference`, `condition`, `copied_on_gregorian`, `copied_on_native`, `countermark`, `current_status`, `date_begin`, `date_end`, `date_range`, `description`, `edition_year`, `end_date`, `era`, `extent`, `illumination`, `illustration`, `inception`, `instance_of`, `institution`, `inventory_number`, `length`, `manuscript_cover`, `manuscript_cover_dimension`, `manuscript_paper_dimension`, `name`, `pages`, `physical_characteristics`, `project_no`, `publication_date`, `publisher`, `rubrication`, `shelfmark`, `source`, `start_date`, `support`, `text_block_dimension`, `type_of_record`, `watermark` |
| Table | 10 | `file`, `licence`, `name`, `rows`, `sha256` |
| Term | 30 | `name` |

Counts are of the current store; `mise run build` refreshes them.

## Relations

| Relation | Says | Properties |
| --- | --- | --- |
| `AUTHORED_BY` | A column names the author of a text. `slot` rides the relation. Fed by DREAMSEA item_N_author and the Wikidata wd_P50, as qids. "Anonymous" makes no relation. Layer 1. | `field`, `origin`, `slot` |
| `CALLED` | The first string is an identifier. A gazetteer row gives the second string as its label. Fed by kb_place, from wikidata_id to label, one relation per row. `table` and `row` carry the trace, because the relation does not start at a Record. Layer 1. | `field`, `origin`, `row`, `table` |
| `CONTAINS` | An item title field gives a text that the record holds. The text is a Name (item 55). `slot` is the item number and `script_as_written` names the script the title is printed in. Fed by DREAMSEA item_N_title_in_english_script, item_N_title_in_native_script and item_N_title_in_roman_script. Layer 1. | `field`, `origin`, `script_as_written`, `slot` |
| `COPIED_AT` | A column names the place of copying. Fed by DREAMSEA place_of_copying. "Anonymous" makes no relation. Layer 1. | `field`, `origin` |
| `COPIED_BY` | A column names the copyist. Fed by DREAMSEA copyist. "Anonymous" makes no relation. Layer 1. | `field`, `origin` |
| `DESCRIBED_IN` | A field cites a work of scholarship that describes the record. Fed by the Library publications_about_described_materials, one citation on each line, and by DREAMSEA catalog_reference where the value holds a four-digit year (item 35). Layer 1. | `field`, `origin` |
| `EXHIBITED_IN` | An exhibition showed the record. Fed by the Library exhibitions (item 32). Layer 1. | `field`, `origin` |
| `FOLDS_TO` | The first string folds to the second: equal under the fold of case, the diacritics of Latin letters, the ASCII full stop and runs of whitespace. Declared here; no code writes it yet. Resolution. | `basis`, `heuristic` |
| `FORMS_TO` | The first string has the form of the second under the notation of its dataset. Declared here; no code writes it yet. Resolution. | `basis`, `heuristic` |
| `GLOSS_OF` | The first string is the gloss of the second in one value. Declared here; no code writes it yet. Resolution. | `basis`, `heuristic` |
| `HAS_COLOPHON` | A field named colophon holds this text. Layer 1. | `field`, `origin` |
| `HAS_PAGE` | A page title puts the page under the scan. The join is the file name, which Wikisource publishes. Layer 1. | `field`, `origin` |
| `HAS_STRING` | The string at this place is this string. Declared here; the interpretation step writes the rows. Layer 1. | `field`, `origin` |
| `HAS_SUBJECT` | The dataset files the record under a subject. Fed by DREAMSEA subject_matter (item 32). Layer 1. | `field`, `origin` |
| `HELD_BY` | A column names the keeper. Fed by DREAMSEA name_of_collection and the Wikidata wd_P195, as qids. Layer 1. | `field`, `origin` |
| `IDENTIFIED_BY` | The dataset prints this identifier for the record. Fed by the Library reference, the DREAMSEA msid, the Wikisource index title, the Wikidata qid, and the Wikidata inventory number wd_P217 (item 49). Layer 1. | `field`, `origin` |
| `IN_COLLECTION` | A column files the record under a named body. Fed by the Library ancestor, ancestor_title, hierarchy, collection_area, project_collections and sets. Layer 1. | `field`, `origin` |
| `IN_SCRIPT` | A column names the script. Fed by the Library script and the DREAMSEA script. Layer 1. | `field`, `origin` |
| `INTERPRETED_AS` | A source read this place as this term. An interpretation never leaves its input, and it names its source and its confidence. Declared here; the interpretation step writes the rows. Layer 2. | `confidence`, `source`, `value` |
| `LOCATED_IN` | A column names where the record is. `level` names the grain of the column. Fed by DREAMSEA city_province and country, and the Wikidata wd_P276, wd_P131 and wd_P17, as qids. Layer 1. | `field`, `level`, `origin` |
| `MENTIONS` | This field of the Record holds a string at this place. The Mention carries the address; HAS_STRING carries the string. Declared here; the interpretation step writes the rows. Layer 1. | `field`, `origin` |
| `ORIGINATED_IN` | A column names where the record came from. Fed by the Library place_of_origin. Layer 1. | `field`, `origin` |
| `READ_FROM` | This Record comes from this table. `row` gives the key as the table prints it. A DREAMSEA Record carries two READ_FROM relations, one per table. Layer 0. | `row` |
| `READ_FROM` | This Page comes from this table. `row` gives the page title. Layer 0. | `row` |
| `RELATED_TO` | The catalogue names a person, a body or a place that relates to the record. Fed by the Library related_names and related_places (item 32). Layer 1. | `field`, `origin` |
| `SPONSORED_BY` | A column names the sponsor. Fed by DREAMSEA sponsor. "Anonymous" makes no relation. Layer 1. | `field`, `origin` |
| `TABLE_OF` | This table belongs to this dataset. Layer 0. |  |
| `TITLED` | A title field gives this title. A title is a Name, like every other string (item 55). Fed by the Library title, the Wikisource param_title on a trusted page only (item 33), and the Wikidata label_en, wd_P1476 and aliases_en. Layer 1. | `field`, `origin` |
| `USED_AS` | A relation or a reading takes the string as this term. Declared here; no code writes it yet. Resolution. | `basis`, `heuristic` |
| `VARIANT_OF` | The first string is the hub under another spelling. Declared here; no code writes it yet. Resolution. | `basis`, `heuristic` |
| `WRITTEN_IN` | A column names the language. `slot` rides the relation when the column is per item. Fed by the Library language and languages, DREAMSEA item_N_language, and the Wikidata wd_P407, as qids. Layer 1. | `field`, `origin`, `slot` |

## Properties

Every property, its type, and what the declaration asserts of it.

### Colophon

| Property | Type | Asserted |
| --- | --- | --- |
| `name` | STRING | key, must exist |
| `text_as_written` | STRING | must exist |

### Dataset

| Property | Type | Asserted |
| --- | --- | --- |
| `licence` | STRING | must exist |
| `name` | STRING | key, must exist |

### Mention

| Property | Type | Asserted |
| --- | --- | --- |
| `end` | INTEGER | must exist |
| `field` | STRING | must exist |
| `name` | STRING | key, must exist |
| `start` | INTEGER | must exist |

### Name

| Property | Type | Asserted |
| --- | --- | --- |
| `name` | STRING | key, must exist |

### Page

| Property | Type | Asserted |
| --- | --- | --- |
| `level` | STRING |  |
| `name` | STRING | key, must exist |
| `revised_at` | STRING |  |
| `text_bytes` | INTEGER |  |

### Publication

| Property | Type | Asserted |
| --- | --- | --- |
| `name` | STRING | key, must exist |

### Record

| Property | Type | Asserted |
| --- | --- | --- |
| `address` | STRING |  |
| `binding` | STRING |  |
| `catalog_reference` | STRING |  |
| `condition` | STRING |  |
| `copied_on_gregorian` | STRING |  |
| `copied_on_native` | STRING |  |
| `countermark` | STRING |  |
| `current_status` | STRING |  |
| `date_begin` | STRING |  |
| `date_end` | STRING |  |
| `date_range` | STRING |  |
| `description` | STRING |  |
| `edition_year` | STRING |  |
| `end_date` | STRING |  |
| `era` | STRING |  |
| `extent` | STRING |  |
| `illumination` | STRING |  |
| `illustration` | STRING |  |
| `inception` | STRING |  |
| `instance_of` | STRING |  |
| `institution` | STRING |  |
| `inventory_number` | STRING |  |
| `length` | STRING |  |
| `manuscript_cover` | STRING |  |
| `manuscript_cover_dimension` | STRING |  |
| `manuscript_paper_dimension` | STRING |  |
| `name` | STRING | key, must exist |
| `pages` | STRING |  |
| `physical_characteristics` | STRING |  |
| `project_no` | STRING |  |
| `publication_date` | STRING |  |
| `publisher` | STRING |  |
| `rubrication` | STRING |  |
| `shelfmark` | STRING |  |
| `source` | STRING |  |
| `start_date` | STRING |  |
| `support` | STRING |  |
| `text_block_dimension` | STRING |  |
| `type_of_record` | STRING |  |
| `watermark` | STRING |  |

### Table

| Property | Type | Asserted |
| --- | --- | --- |
| `file` | STRING | must exist |
| `licence` | STRING | must exist |
| `name` | STRING | key, must exist |
| `rows` | INTEGER | must exist |
| `sha256` | STRING | must exist |

### Term

| Property | Type | Asserted |
| --- | --- | --- |
| `name` | STRING | key, must exist |

### AUTHORED_BY

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `slot` | INTEGER |  |

### CALLED

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `row` | STRING | must exist |
| `table` | STRING | must exist |

### CONTAINS

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `script_as_written` | STRING |  |
| `slot` | INTEGER |  |

### COPIED_AT

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### COPIED_BY

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### DESCRIBED_IN

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### EXHIBITED_IN

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### FOLDS_TO

| Property | Type | Asserted |
| --- | --- | --- |
| `basis` | STRING | must exist |
| `heuristic` | STRING | must exist |

### FORMS_TO

| Property | Type | Asserted |
| --- | --- | --- |
| `basis` | STRING | must exist |
| `heuristic` | STRING | must exist |

### GLOSS_OF

| Property | Type | Asserted |
| --- | --- | --- |
| `basis` | STRING | must exist |
| `heuristic` | STRING | must exist |

### HAS_COLOPHON

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### HAS_PAGE

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### HAS_STRING

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### HAS_SUBJECT

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### HELD_BY

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### IDENTIFIED_BY

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### IN_COLLECTION

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### IN_SCRIPT

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### INTERPRETED_AS

| Property | Type | Asserted |
| --- | --- | --- |
| `confidence` | FLOAT | must exist |
| `source` | STRING | must exist |
| `value` | STRING |  |

### LOCATED_IN

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `level` | STRING |  |
| `origin` | STRING, one of native, inferred, decided | must exist |

### MENTIONS

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### ORIGINATED_IN

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### READ_FROM

| Property | Type | Asserted |
| --- | --- | --- |
| `row` | STRING | must exist |

### READ_FROM

| Property | Type | Asserted |
| --- | --- | --- |
| `row` | STRING | must exist |

### RELATED_TO

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### SPONSORED_BY

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### TABLE_OF

| Property | Type | Asserted |
| --- | --- | --- |

### TITLED

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |

### USED_AS

| Property | Type | Asserted |
| --- | --- | --- |
| `basis` | STRING | must exist |
| `heuristic` | STRING | must exist |

### VARIANT_OF

| Property | Type | Asserted |
| --- | --- | --- |
| `basis` | STRING | must exist |
| `heuristic` | STRING | must exist |

### WRITTEN_IN

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `slot` | INTEGER |  |

The origins are `native`, `inferred` and `decided` (docs/laws.md).
