// Q16 - which manuscripts share a scribe
// id: Q16
// act: 8
// shape: rows
// question: Which manuscripts share a scribe?
// expectation: thousands of pairs over a few hundred copyists; the first fifty stand for the field
// reason: no two records share a copyist
MATCH (r1:Record)-[:COPIED_BY]->(n:Name)<-[:COPIED_BY]-(r2:Record)
WHERE r1.name < r2.name
RETURN n.name AS copyist, r1.name AS record_one, r2.name AS record_two
ORDER BY copyist, record_one, record_two
LIMIT 50
