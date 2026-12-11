// Q09 - which texts a record calls a version, a translation or a copy of another
// id: Q09
// act: 6
// shape: rows
// question: Which texts does a record call a version, a translation or a copy of another?
// expectation: about 68 version readings; the phrases name the epic and its kin
// reason: no record carries a versions reading
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "versions"})
MATCH (m)-[:HAS_STRING]->(s:Name)
RETURN r.name AS record, m.field AS field, s.name AS as_written
ORDER BY record
LIMIT 40
