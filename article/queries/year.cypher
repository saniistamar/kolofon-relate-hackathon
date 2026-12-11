// id: year
// question: What else was written down in 1814?
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(n:Name {name: "1814"})
OPTIONAL MATCH (r)-[:TITLED]->(t:Name)
RETURN r.name AS record, m.field AS field, collect(DISTINCT t.name) AS title
ORDER BY record
