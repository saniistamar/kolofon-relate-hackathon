// Q13 - records that name a place where another dataset holds manuscripts
// id: Q13
// act: 5
// shape: rows
// question: Which records name a place where another dataset holds manuscripts?
// expectation: the prose places of the Library that reach a DREAMSEA or Wikidata location
// reason: no prose place reaches a location another dataset holds
MATCH (a:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "places"})
MATCH (m)-[:HAS_STRING]->(s:Name)
MATCH (s)-[:FOLDS_TO*0..1]->(x:Name)
MATCH (b:Record)-[:LOCATED_IN]->(x)
WHERE b <> a
MATCH (b)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(d:Dataset)
WITH x.name AS place, a.name AS record_in_prose, d.name AS dataset_there, count(DISTINCT b) AS records_there
RETURN place, record_in_prose, dataset_there, records_there
ORDER BY records_there DESC, place
LIMIT 30
