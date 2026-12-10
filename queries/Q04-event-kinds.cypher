// Q04 - custody events that share a kind and a year
// question: Which custody events share a kind and a year?
// param: limit=40
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE r.kind = 'party'
RETURN r.verb AS verb, r.date_as_written AS date_as_written,
       count(*) AS events
ORDER BY events DESC
LIMIT $limit
