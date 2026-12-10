// Q21 - cited shelfmarks outside the catalogue
// question: Which cited shelfmarks sit in a collection we have not read?
// param: limit=50
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE r.kind = 'shelfmark'
RETURN m.name AS record, n.name AS cited_shelfmark, r.sentence AS sentence
LIMIT $limit
