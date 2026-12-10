// Q22 - the joins that failed
// question: Which joins failed, and of which kind?
// param: limit=30
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE r.span_source = 'none'
RETURN r.kind AS kind, r.field AS field, count(*) AS failed
ORDER BY failed DESC
LIMIT $limit
