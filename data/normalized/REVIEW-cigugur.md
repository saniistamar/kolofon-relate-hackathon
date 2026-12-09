# Review: the Cigugur records (DREAMSEA, collection Paseban Tri Panca Tunggal)

The public tables must show nothing that the community does not already
show (kolofon/000 D12). This is that review, done on the 628 records of
the collection `Paseban Tri Panca Tunggal` at Cigugur, before they
landed here. The gates that emptied fields are kolofon/001 D6.

## Method

1. Read `dreamsea_listing.csv` and `dreamsea_detail.csv` as exported,
   and select every row whose collection is `Paseban Tri Panca
   Tunggal`. 628 listing rows, 628 detail rows, the same 628 `msid`s.
2. Classify every column. A column is a **detail-page field** when
   `dreamsea_field_map` maps it from a DREAMSEA page label. A listing
   column is a **listing-page cell** when the private data dictionary
   records it as the listing row's cell, verbatim. Everything else is a
   **build column**: our key, our scrape bookkeeping, our licence.
3. Collect every value in a name-bearing column and ask one question:
   did the DREAMSEA page print it?

## Result

Record count: **628**.

Detail columns: 87 are detail-page fields (the field map is the
record of the page's own labels: `Copyist`, `Sponsor`, `Name of
collection`, `Place of copying`, the ten item slots, the physical
descriptions). 3 are build columns: `msid` (our key), `parse_ok`
(scrape bookkeeping), `licence` (our licence statement).

Listing columns: `country`, `city`, `collection`, `title`,
`shelfmark`, `ds_no` are the listing row's cells, verbatim. `msid`,
`detail_url`, `licence` are build columns.

Every column of these tables is a field of a DREAMSEA page or a build
column. No column exists that the page does not have.

Names in the 628, with where they come from:

| Column | Distinct values | Who |
| --- | --- | --- |
| `name_of_collection` | 1 | `Paseban Tri Panca Tunggal`, the community's own institution |
| `institution` | 1 | `HMML; DREAMSEA` |
| `copyist` | 3 | `Anonymous` (371), `Raden Amir` (19), `Jacobs` (1) — all printed on the page |
| `sponsor` | 1 | `Anonymous` (391) |
| `item_1_author` | 4 | `Pangeran Madrais` and spellings, `Pangeran Tedjabuwana`, `Anonymous` — all printed on the page |

Every name the tables carry, the page printed first. The community
shows these already; we repeat them with credit and give no person a
node, no biography (kolofon/000 D12).

Withheld, in these 628: nothing to withhold. No private collector's
name occurs here — the collection is the community's. The D6 gates ran
again on these rows and hold: 0 private-collection names, 0 image
links (the `iiif_manifest` column is empty by gate), 0 proofreader
fields (that gate belongs to Wikisource, not DREAMSEA).

## Verdict

The 628 Cigugur records show nothing beyond what the community already
shows. Cleared for publication.
