// Q11 - every person a record names, in what role
// question: Every person a record names, and in what role
// param: limit=50
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE r.kind = 'person'
RETURN m.name AS record, n.name AS person, r.field AS field,
       r.sentence AS sentence
LIMIT $limit
