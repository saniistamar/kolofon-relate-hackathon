// Q12 - every place a record's prose names
// question: Every place a record's prose names
// param: limit=40
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE r.kind = 'place'
RETURN n.name AS place, count(DISTINCT m.name) AS records
ORDER BY records DESC
LIMIT $limit
