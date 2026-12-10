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
| Collection | 1,059 | `name` |
| Language | 175 | `name` |
| Manuscript | 14,314 | `dataset`, `name` |
| Name | 3,990 | `name` |
| Place | 54,722 | `name` |
| Script | 156 | `name` |
| Text | 48,071 | `name` |

Counts are of the current store; `mise run build` refreshes them.

## Relations

| Relation | Says | Properties |
| --- | --- | --- |
| `AUTHORED_BY` | Who wrote the work inside it. | `field`, `itemNo`, `origin`, `role`, `table` |
| `CITES` | One manuscript cites another by its shelfmark, in its own words. | `confidence`, `defect`, `field`, `origin`, `sentence`, `spanEnd`, `spanSource`, `spanStart` |
| `CONTAINS` | The manuscript holds this work. The catalogue's own slots, the Wikisource leaves, and the works the prose names. | `confidence`, `field`, `itemNo`, `origin`, `qualityLevel`, `scriptVariant`, `sentence`, `spanEnd`, `spanSource`, `spanStart`, `table` |
| `COPIED_AT` | Where it was copied, under the place's exact label. | `dateGregorian`, `dateNative`, `field`, `origin`, `table` |
| `COPIED_BY` | Who copied it. The catalogue's column, or a sentence read from the prose. | `confidence`, `dateAsWritten`, `dateGregorian`, `dateNative`, `field`, `origin`, `role`, `sentence`, `spanEnd`, `spanSource`, `spanStart`, `table` |
| `HELD_BY` | Who keeps it now, under the name the catalogue prints. | `field`, `origin`, `table` |
| `IN_SCRIPT` | The script it is written in. | `field`, `origin`, `part`, `table` |
| `LOCATED_AT` | Where it sits now: city, province, country. | `field`, `origin`, `table` |
| `MENTIONS` | The prose names somebody. The sentence, the span, the verb and the role ride the relation, so a claim can be read back exactly as the catalogue prints it. | `confidence`, `dateAsWritten`, `field`, `kind`, `origin`, `place`, `role`, `sentence`, `spanEnd`, `spanSource`, `spanStart`, `verb` |
| `ORIGINATED_IN` | Where the work came from. | `field`, `origin`, `table` |
| `SAID_TO_BE` | The catalogue calls this a copy, a version or a translation, in its own words. | `asPrinted`, `confidence`, `field`, `origin`, `sentence`, `spanEnd`, `spanSource`, `spanStart` |
| `SAME_HAND` | The catalogue says these two manuscripts are in the same hand. | `confidence`, `field`, `origin`, `sentence`, `spanEnd`, `spanSource`, `spanStart` |
| `SPONSORED_BY` | Who paid for the copy. The sponsor is not the copyist; the two relations stay apart. | `dateGregorian`, `dateNative`, `field`, `origin`, `role`, `table` |
| `WRITTEN_IN` | The language it is written in. | `field`, `itemNo`, `origin`, `part`, `table` |

## Properties

Every property, its type, and what the declaration asserts of it.

### Collection

| Property | Type | Asserted |
| --- | --- | --- |
| `name` | STRING | key |

### Language

| Property | Type | Asserted |
| --- | --- | --- |
| `name` | STRING | key |

### Manuscript

| Property | Type | Asserted |
| --- | --- | --- |
| `dataset` | STRING, one of british-library, dreamsea, wikisource, wikidata |  |
| `name` | STRING | key |

### Name

| Property | Type | Asserted |
| --- | --- | --- |
| `name` | STRING | key |

### Place

| Property | Type | Asserted |
| --- | --- | --- |
| `name` | STRING | key |

### Script

| Property | Type | Asserted |
| --- | --- | --- |
| `name` | STRING | key |

### Text

| Property | Type | Asserted |
| --- | --- | --- |
| `name` | STRING | key |

### AUTHORED_BY

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `itemNo` | INTEGER |  |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `role` | STRING |  |
| `table` | STRING |  |

### CITES

| Property | Type | Asserted |
| --- | --- | --- |
| `confidence` | FLOAT |  |
| `defect` | STRING |  |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `sentence` | STRING |  |
| `spanEnd` | INTEGER |  |
| `spanSource` | STRING |  |
| `spanStart` | INTEGER |  |

### CONTAINS

| Property | Type | Asserted |
| --- | --- | --- |
| `confidence` | FLOAT |  |
| `field` | STRING | must exist |
| `itemNo` | INTEGER |  |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `qualityLevel` | STRING |  |
| `scriptVariant` | STRING |  |
| `sentence` | STRING |  |
| `spanEnd` | INTEGER |  |
| `spanSource` | STRING |  |
| `spanStart` | INTEGER |  |
| `table` | STRING |  |

### COPIED_AT

| Property | Type | Asserted |
| --- | --- | --- |
| `dateGregorian` | STRING |  |
| `dateNative` | STRING |  |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `table` | STRING |  |

### COPIED_BY

| Property | Type | Asserted |
| --- | --- | --- |
| `confidence` | FLOAT |  |
| `dateAsWritten` | STRING |  |
| `dateGregorian` | STRING |  |
| `dateNative` | STRING |  |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `role` | STRING |  |
| `sentence` | STRING |  |
| `spanEnd` | INTEGER |  |
| `spanSource` | STRING |  |
| `spanStart` | INTEGER |  |
| `table` | STRING |  |

### HELD_BY

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `table` | STRING |  |

### IN_SCRIPT

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `part` | INTEGER |  |
| `table` | STRING |  |

### LOCATED_AT

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `table` | STRING |  |

### MENTIONS

| Property | Type | Asserted |
| --- | --- | --- |
| `confidence` | FLOAT |  |
| `dateAsWritten` | STRING |  |
| `field` | STRING | must exist |
| `kind` | STRING |  |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `place` | STRING |  |
| `role` | STRING |  |
| `sentence` | STRING |  |
| `spanEnd` | INTEGER |  |
| `spanSource` | STRING |  |
| `spanStart` | INTEGER |  |
| `verb` | STRING |  |

### ORIGINATED_IN

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `table` | STRING |  |

### SAID_TO_BE

| Property | Type | Asserted |
| --- | --- | --- |
| `asPrinted` | STRING |  |
| `confidence` | FLOAT |  |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `sentence` | STRING |  |
| `spanEnd` | INTEGER |  |
| `spanSource` | STRING |  |
| `spanStart` | INTEGER |  |

### SAME_HAND

| Property | Type | Asserted |
| --- | --- | --- |
| `confidence` | FLOAT |  |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `sentence` | STRING |  |
| `spanEnd` | INTEGER |  |
| `spanSource` | STRING |  |
| `spanStart` | INTEGER |  |

### SPONSORED_BY

| Property | Type | Asserted |
| --- | --- | --- |
| `dateGregorian` | STRING |  |
| `dateNative` | STRING |  |
| `field` | STRING | must exist |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `role` | STRING |  |
| `table` | STRING |  |

### WRITTEN_IN

| Property | Type | Asserted |
| --- | --- | --- |
| `field` | STRING | must exist |
| `itemNo` | INTEGER |  |
| `origin` | STRING, one of native, inferred, decided | must exist |
| `part` | INTEGER |  |
| `table` | STRING |  |

The origins are `native`, `inferred` and `decided` (docs/laws.md).
