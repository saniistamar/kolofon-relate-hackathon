// id: stranger
// question: Who is the other Crawford, to the catalogue?
MATCH (s:Name {name: "Lord Crawford"})
OPTIONAL MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(s)
RETURN s.name AS string, r.name AS record, m.field AS field
ORDER BY record
