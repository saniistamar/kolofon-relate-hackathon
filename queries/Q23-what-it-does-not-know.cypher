// Q23 - what a record says it does not know
// id: Q23
// act: 10
// shape: rows
// question: What does a record say it does not know?
// expectation: the two notes of act 4 say a leaf belongs elsewhere; the misbound and the upside down follow
// reason: no record carries a defect_note reading
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "defect_note"})
MATCH (m)-[:HAS_STRING]->(s:Name)
RETURN r.name AS record, m.field AS field, m.start AS place_start, m.end AS place_end, s.name AS as_written
ORDER BY record, place_start
LIMIT 30
