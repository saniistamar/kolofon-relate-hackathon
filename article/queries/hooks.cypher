// id: hooks
// question: How many records hang from each name?
MATCH (n:Name) WHERE n.name IN ["John Crawfurd", "Raja of Buleleng", "1814"]
OPTIONAL MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(n)
RETURN n.name AS name, count(DISTINCT r) AS records
ORDER BY records DESC
