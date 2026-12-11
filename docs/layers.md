# The layers, and the register of resolution

The store is built in four layers (kolofon/004 D1). Each stands on the
one before it and can be removed without touching it: delete the
resolution layer's rows and layers 0 to 2 are whole and true. The run
order and what each step refuses is `docs/pipeline.md`; this page is
the register — what each layer is, and the resolution layer's own
vocabulary: its seven laws, the eight structural properties, and the
six heuristics, each with the properties it reads, what it writes, and
the refusals it made on this store.

## The four layers

| Layer | What it holds | What it writes | What it refuses |
| --- | --- | --- | --- |
| 0 — raw | The five datasets as nodes, their twelve tables, and a path from every row back to them | `Dataset`, `Table`, `TABLE_OF`, `READ_FROM` | Everything: it interprets nothing. A row is a locator, never a node |
| 1 — structure | The datasets in one store, as the meaning each field is assumed to have (`docs/fields.md`) | `Record`, `Page`, `Colophon`, `Publication`, `Name`; twenty-one relation types, each with `origin` and `field` | An unstated value; a column with no earning note; any join between datasets; any reading of a sentence |
| 2 — interpretation | What one value at one place may be read as, beyond the label of its field | `Mention`, `MENTIONS`, `HAS_STRING`, `INTERPRETED_AS` to a `Term`, with `source` and `confidence` | Anything past its input: no comparison, no reading on a Name, no fact asserted — only attributed |
| resolution | The leads: what the structure of the graph proposes beside the strings | `FOLDS_TO`, `FORMS_TO`, `VARIANT_OF`, `GLOSS_OF`, `USED_AS`, each with `heuristic` and `basis` | A merge; a value of the store; a lead past a label with several identifiers |

Identity is the literal in every layer: one string is one `Name`,
shared by every record and every dataset that write it. The five words
`Manuscript`, `Person`, `Place`, `Work` and `Collection` stay unused —
a resolved family is read by traversal, not by a label.

## The laws of the resolution layer

1. **A heuristic names the structural properties it reads.** A rule
   on strings alone is not a heuristic of this layer.
2. **A heuristic names no value of the store.** It may declare the
   notation of a dataset, and it may set a number such as a
   threshold. It may not hold because of a string we have seen. The
   lint beside the laws enforces this over the heuristic sources.
3. **It writes beside.** Nothing merges, and nothing in layers 0 to 2
   changes. Two spellings stay two Names, and the count of every
   label is the same before and after the layer runs (law 5).
4. **Every lead names its heuristic and carries its basis** — the
   values of the properties it stood on, as `from_party | 1842`. A
   lead points from the clue onward: an agent arrives at "John
   Crawdurd" and the relation points on.
5. **The register is closed and enforced.** The layer's writes are
   five declared relation types, and the store refuses an undeclared
   one; the heuristic names are declared, and law 6 refuses a lead
   that names none of them.
6. **A heuristic is admitted with its measurement.** The report
   shows what it resolved and what it refused; a heuristic that
   cannot show a refusal is not admitted.
7. **The layer is a cache.** A run builds it, and a later run builds
   it again. The ledger `data/decisions/verdicts.csv` stands beside
   it: a `reject` suppresses the lead of that pair, an `accept`
   marks it decided, and the build reads the file.

The layer has no number (item 54). It runs after layer 2 in the same
build, and it is the last writer.

## The eight structural properties

The vocabulary is layer 2's: a Record reaches a Mention by `MENTIONS`,
a Mention reaches its Name by `HAS_STRING`, and a Mention carries
`INTERPRETED_AS` to a Term with a source, a confidence and sometimes a
value. A Record also reaches Names straight from the columns of layer
1. A "property" is a property of the graph, never of the string.

1. **What reaches a string.** For a Name, the set of pairs of a
   relation and a dataset where a Record reaches the string through
   that relation — through a column, or through a mention with its
   terms.
2. **How a reading takes it.** For a string, for each Term, how many
   of its mentions carry that Term.
3. **The reach.** For a string, how many distinct Records reach it,
   through a relation or through a mention.
4. **One record names both.** For two strings, whether one Record
   reaches both. Weak alone: a record names many things.
5. **The frame of a mention.** The other mentions of the same field
   of the same Record, and what the interpretations say around it.
   Two mentions share a context when they carry the same role, if
   both carry one, and when a date of the one frame equals a date of
   the other. A date is a context; a verb, a role or a slot alone is
   not (item 46).
6. **The identifier of a record.** The Name that `IDENTIFIED_BY`
   gives for a Record, and the notation in which the dataset writes
   it (`docs/fields.md`). The build checks the declaration against
   the identifiers themselves.
7. **A row of the KB.** A Name that an identifier reaches through
   `CALLED`, and how many identifiers reach it. 38,428 of the 54,361
   labels answer to one identifier; 15,933 to several.
8. **One value pairs two strings.** Two mentions in one Record and
   one field, one read as `glossed` and one as `gloss` — the bracket
   pattern of layer 2.

## The six heuristics

Every count below is from `data/resolution/report.json`, written by
this build. The report carries the full lists: what each heuristic
resolved, what it refused, and why.

### The fold

**Reads:** the strings of the store (1 and 3). **Writes:**
`FOLDS_TO`, Name to Name.

Two strings fold to one key when they are equal after four
operations, and after no other: case is folded; a combining mark is
dropped where its base letter is Latin and kept where the base is of
another script; the ASCII full stop is dropped; runs of whitespace
become one space. For every key two strings or more share, each
string takes `FOLDS_TO` to the string that the reach ranks first,
ties alphabetical, so two builds give the same store. The fold covers
every Name, the gazetteer's labels among them (R22).

**On this store:** 691 leads, no refusal — the fold refuses nothing;
it only folds. It is how "Rāmāyana" meets "Ramayana", and how
"Mackenzie Collection" meets "Mackenzie collection", which sat on 120
records under two names. A fold blind to the script was measured and
refused: it joins 64 wrong groups in the item titles of DREAMSEA — 30
Thai, 20 Arabic, 10 Lao — so a mark of another script is kept.

### The form of an identifier

**Reads:** the identifier of a record (6), with the notation of its
dataset. **Writes:** `FORMS_TO`, Name to Name.

A Name that is not an identifier takes `FORMS_TO` an identifier of a
Record of its dataset when three things hold: its first word is a
collection word of the dataset; it equals the identifier under the
notation — the key of the fold with the abbreviation `MS` removed
where it is not the first word; and that identifier is the only one
equal to it. `IDENTIFIED_BY`, which is layer 1, then gives the
Record.

**On this store:** 42 leads over the Library's 482 identifiers; 21
refused, each with its reason. The refusals are the notation's next
chapter, and each is a different thing: a list (`Add MS 12280,
12287`), a range (`Add. 12354-7`), a suffix in brackets (`Add. 12294
(A)`), a truncated cell (`Add. 12346 (G`), and the shelf of another
library (`MSS Eur C 214`). None is added until a question needs it.
The notation is declared for the Library alone.

### The near name of a hub

**Reads:** the reach (3); then one of three — one record names both
(4), the frame (5), or how a reading takes the two strings (2).
**Writes:** `VARIANT_OF`, Name to Name, from the string that fewer
records name to the hub.

A hub is a Name that five Records or more reach, and that holds a
word of four letters or more. A Name is near a hub when fewer Records
reach it, both hold a word of four letters or more, the strings are
not equal under the fold, and their tokens align under the strict
rule: same tokens in order, or one letter apart where the hub's token
has five letters or more, or an initial of two letters at most, or a
tail that aligns with the hub's last tokens — no word added, and at
least one token of three letters or more that is not an initial. The
hub holds the near name when one record names both, or the frames
share a date, or every mention of the two carries one and the same
Term — place, places and copied_place grouped into one noun (R22).

**On this store:** 50 leads beside the hubs of the Library's prose,
the columns of DREAMSEA, and the labels of Wikidata — the widened
measurement of the stretch reads all three — and 7 refusals. The
family of the story is all here: `Crawford → John Crawfurd` (one
record names both: Add MS 12321, the transposed note), `Crawfurd →
John Crawfurd` (Add MS 12279), `J. Crawfurd → John Crawfurd` (Add MS
12277), `John Crawdurd → John Crawfurd` (the frame: `from_party |
1842`), `Crawford → Crawfurd` (the frame: `persons | 1814`), and
beside them `A. Acri → Andrea Acri`, `Mandura → Madura`, and the
copyists of DREAMSEA — among them `Amir → Raden Amir` (one record
names both) and `Amīr → Raden Amir` (the two are read alike), the
copyist of the Cigugur law under his two spellings, the second read
from the colophon round's `signature` field. The refusals each carry
their reason in the report: `Leiden` against the hub `John Leyden` —
Leiden is a city, no record names both, its rows carry no date, and
the leading word would be left out — and, from the widened
measurement, `Niya' Sambungna` at one letter, four near spellings of
the hub `Chua (novice) Mi`, and `Amīr` against a hub that is a
fragment of a colophon phrase. The parameters are declared — a hub is
five records; a word is four letters; a one-letter slip asks five
letters; an initial is two letters at most — and the report prints
what each setting resolved, so a later setting is a choice made on
evidence.

### The gloss

**Reads:** one value pairs two strings (8); and, as the anchor, what
reaches the string (1). **Writes:** `GLOSS_OF`, Name to Name; and
`VARIANT_OF` for its second step.

Two mentions in one Record and one field, one read `glossed` and one
`gloss`, resolve to each other when a read or a column of layer 1
names at least one of the two strings at another place. The mentions
of the bracket pattern do not count as the anchor, and the KB does
not count: allowing it would hold "puluh [tiga]" and "selamat
[mata]", pairs of common words where one word happens to be a label
(item 51). When two strings are each the gloss of one and the same
word, the one that fewer records name takes `VARIANT_OF` the other.

**On this store:** 31 pairs considered, 12 leads — 11 `GLOSS_OF` and
one `VARIANT_OF` — and 20 refusals, each with its reason. The story's
pairs are all here: `Sumanap [Sumĕnĕp]`, `Samanap [Sumĕnĕp]`,
`Blilling [Buleleng]`, `Blilling [Boleleng]` — whose two glosses make
`Boleleng VARIANT_OF Buleleng` — and `Cheribon [Cirĕbon]`. The anchor
turns away the nine `[sic]` pairs of the catalogue and five common
words, with no word named; it also turns away five true pairings
whose words appear nowhere else — `Sebteber [September]`, `Siyudana
[Suyudana]`, `Weerapatty [Surapati]`, `Jaya [Trunajaya]`,
`Panamhehan [Panĕmbahan]` — the price of never naming a value.

### The kind by structure

**Reads:** what reaches a string (1), and how a reading takes it (2).
**Writes:** `USED_AS`, Name to Term.

No rule on strings. A Name takes `USED_AS` a Term when a relation of
layer 1 reaches it and the register gives that relation the meaning
of the Term, or when a mention of it carries that Term. The Terms are
the nouns of the register: `AUTHORED_BY` an author, `CONTAINS` a
title, `COPIED_AT` a place, `COPIED_BY` a copyist, `HAS_SUBJECT` a
subject, `HELD_BY` a holder, `IN_COLLECTION` a collection,
`IN_SCRIPT` a script, `LOCATED_IN` a place, `ORIGINATED_IN` an
origin, `SPONSORED_BY` a sponsor, `TITLED` a title, `WRITTEN_IN` a
language — and the terms of the readings beside them. Each lead
carries its basis, so a column's word and a read's word stay apart on
the string.

**On this store:** 29,051 leads, the colophon round's terms among
them — the signature, the checker, and the act of copying, which the
colophon reads brought. The heuristic decides nothing and hides
nothing: where a reading disagrees with the columns — the reads
called "Javanese" a place eleven times, and `WRITTEN_IN` calls it a
language — both statements stand, each attributed to its source, and
the disagreement is readable.

### The label of the KB

**Reads:** a row of the KB (7), over the strings a reading took as
places (2) — `place`, `places` and `copied_place` grouped into one
noun. **Writes:** nothing.

A string in scope meets a label of the KB when the key of the string
equals the key of the label, as printed or after the fold. The label
resolves to an identifier only when exactly one identifier reaches it
through `CALLED`; where several reach it, the chain stops at the
label and carries the count (item 52). The KB at a distance — one
letter, a consonant skeleton — is refused (item 53): the measurement
showed "Bali" giving four candidates and "Berlin" giving `berlian`.

**On this store:** 28 strings resolve to one identifier — `Sumenep`
answers to Q11773508 and nothing else, and the chain of the story
ends there: `Sumanap` glosses to `Sumĕnĕp`, which folds to `Sumenep`,
which one identifier answers. 54 chains stop at a label with several
identifiers — `Buleleng` three, `Madura` four, `Tegalarum` nine — and
181 strings are not in the KB at all: `Bali`, `Java`, `Blilling`,
`Boleleng` among them. The gazetteer holds places and organisations
only, and it holds none of the story's Balinese courts.

## What the heuristics may hold by

| Heuristic | A number it sets | A notation it declares | A value it names |
| --- | --- | --- | --- |
| The fold | None | Which marks carry no letters | None |
| The form of an identifier | None | The notation of the identifier, per dataset | None |
| The near name of a hub | Five records; four letters; five letters; two letters; three letters | None | None |
| The gloss | None | None | None |
| The kind by structure | None | The Terms, the nouns of the register | None |
| The label of the KB | None | None | None |

The near name's numbers are parameters, and they are declared. They
were set while reading this store, which is a weakness of the same
family; the build prints what each setting resolves and refuses, so
that a later setting is a choice made on evidence.

## What was examined and refused

The candidates the measurement turned away, with the reason:

- The gazetteer at one letter, and by consonant skeleton — the one
  true hit it would give, `Boleleng` for the label `Buleleng`, is
  reached by the gloss without it.
- A word added to a name — 59 pairs held, and the reading of them
  was mostly wrong: it joined two Leiden shelfmarks, "John Leyden"
  against "John Crawfurd" because both were "Purchased", and "East
  Java" for "Java".
- The verb as the context — it held the same wrong pair; a date is a
  context, and a verb is not (item 46).
- A fold blind to the script — 64 wrong groups in the DREAMSEA item
  titles.
- The KB as the anchor of a gloss — it holds pairs of common words.
- A fragment of the sentence splitter as a near name — "Col.", "B",
  "J." are splitter fragments, not names; a string with no word of
  four letters is never a near name (item 50).

## The report and the ledger

`data/resolution/report.json` is the layer's account of itself: per
heuristic, its reads, its parameters, what it resolved, what it
refused and why; beside it, the interpretation layer's counts by
source, and the pairs that fired. `data/decisions/verdicts.csv` is
the ledger of verdicts, with the columns pair, heuristic, verdict,
by, date; it holds no verdict yet — no pair was refused by hand — and
the build reads it every time. Law 8 holds the store's per-heuristic
counts to the report; the lint beside the laws holds the heuristics'
code to the strings.
