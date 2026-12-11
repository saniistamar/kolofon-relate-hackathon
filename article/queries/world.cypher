// id: world
// question: What was this page asked of?
MATCH (r:Record)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(d:Dataset)
RETURN d.name AS dataset, count(DISTINCT r) AS records
ORDER BY records DESC
