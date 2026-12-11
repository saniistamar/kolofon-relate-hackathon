// id: confessions
// question: What does the catalogue admit it does not know?
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "defect_note"})
MATCH (m)-[:HAS_STRING]->(s:Name)
RETURN r.name AS record, s.name AS as_written
ORDER BY record, as_written
