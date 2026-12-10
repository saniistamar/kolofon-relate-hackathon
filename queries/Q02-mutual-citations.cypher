// Q02 - clusters of citing records that are fully joined
// question: Which clusters of citing records are fully joined?
// param: limit=50
MATCH (a:Manuscript)-[:CITES]->(b:Manuscript)-[:CITES]->(a)
RETURN DISTINCT a.name AS one, b.name AS other
LIMIT $limit
