// N02 - where else does the title of a record appear
// id: N02
// act: 1
// shape: rows
// question: Where else does the title of a record appear?
// expectation: the wikidata record for the law book answers; the fold joins the de-macroned spellings
// reason: no other record holds this title, by the literal or by its fold
// param: record=british-library:Add MS 12277
MATCH (:Record {name: $record})-[:TITLED]->(t:Name)
OPTIONAL MATCH (t)-[:FOLDS_TO]->(u:Name)
WITH collect(DISTINCT t) + collect(DISTINCT u) AS titles
UNWIND titles AS groups
UNWIND groups AS n
MATCH (other:Record)-[rel:TITLED|CONTAINS]->(n)
MATCH (other)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(d:Dataset)
RETURN DISTINCT other.name AS record, d.name AS dataset, n.name AS matched_as, type(rel) AS how
ORDER BY dataset, record
LIMIT 40
