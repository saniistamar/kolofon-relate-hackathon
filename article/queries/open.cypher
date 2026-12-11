// id: open
// question: What do the king's two records name, in all?
MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(s:Name {name: "Raja of Buleleng"})
MATCH (r)-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(n:Name)
RETURN r.name AS record, m.field AS field, n.name AS name
ORDER BY record, field, name
