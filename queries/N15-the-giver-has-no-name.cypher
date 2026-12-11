// N15 - what the store holds about the giver
// id: N15
// act: 10
// shape: rows
// question: What does the store hold about the giver?
// expectation: the giver's mentions carry ruler_title and from_party, never persons: a title, not a name
// reason: the store holds no mention of this string
// param: giver=Raja of Buleleng
MATCH (m:Mention)-[:HAS_STRING]->(s:Name)
WHERE s.name = $giver OR (s)-[:VARIANT_OF|GLOSS_OF|FOLDS_TO]->(:Name {name: $giver})
MATCH (m)-[:INTERPRETED_AS]->(t:Term)
MATCH (r:Record)-[:MENTIONS]->(m)
WITH r.name AS record, m.field AS field, m.start AS place_start, s.name AS as_written,
     collect(DISTINCT t.name) AS read_as
RETURN record, field, place_start, as_written, read_as
ORDER BY record, place_start
LIMIT 40
