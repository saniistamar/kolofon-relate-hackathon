// id: kingdom
// question: How is the king's realm spelled?
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(n:Name)
WHERE n.name IN ["Blilling", "Boleleng", "Buleleng", "Raja of Buleleng"]
RETURN n.name AS spelling, collect(DISTINCT r.name) AS records, count(DISTINCT r) AS n
ORDER BY n DESC
