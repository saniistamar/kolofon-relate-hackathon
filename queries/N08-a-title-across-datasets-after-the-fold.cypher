// N08 - which datasets hold one title, after the fold
// id: N08
// act: 6
// shape: rows
// question: Which datasets hold one title?
// expectation: the epic under its ASCII spelling is held by the Library and DREAMSEA; the Wikisource titles fold differently
// reason: no record holds this title, by the literal or by its fold
// param: title=Ramayana
MATCH (t:Name {name: $title})
OPTIONAL MATCH (t)<-[:FOLDS_TO]-(v:Name)
WITH collect(DISTINCT t) + collect(DISTINCT v) AS forms
UNWIND forms AS groups
UNWIND groups AS n
MATCH (r:Record)-[:TITLED|CONTAINS]->(n)
MATCH (r)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(d:Dataset)
RETURN d.name AS dataset, n.name AS as_written, count(DISTINCT r) AS records
ORDER BY dataset, records DESC
LIMIT 30
