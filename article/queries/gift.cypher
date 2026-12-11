// id: gift
// question: What does the record say, name by name, and what book does it carry?
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(n:Name)
WHERE r.name IN ["british-library:Add MS 12277", "british-library:Add MS 12278"]
  AND m.field = "custodial_history"
OPTIONAL MATCH (r)-[:TITLED]->(t:Name)
RETURN r.name AS record, m.start AS at, n.name AS name, t.name AS title
ORDER BY record, at
