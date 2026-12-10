// Q01 - which records cite each other
// question: Which records cite each other?
// param: limit=50
MATCH (a:Manuscript)-[r:CITES]->(b:Manuscript)
RETURN a.name AS from_record, r.sentence AS sentence, b.name AS cites
LIMIT $limit
