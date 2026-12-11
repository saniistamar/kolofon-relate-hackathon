// Q07 - which copyist wrote the most, where and when
// id: Q07
// act: 8
// shape: rows
// question: Which copyist wrote the most, where and when?
// expectation: the Lao monks lead; Monk Mahavamsa near 48 records
// reason: no record carries a copyist column
MATCH (r:Record)-[:COPIED_BY]->(n:Name)
OPTIONAL MATCH (r)-[:COPIED_AT]->(p:Name)
WITH n, count(DISTINCT r) AS records, collect(DISTINCT p.name) AS places,
     collect(DISTINCT r.copied_on_gregorian)[..6] AS copied_on
RETURN n.name AS copyist, records, places, copied_on
ORDER BY records DESC, copyist
LIMIT 12
