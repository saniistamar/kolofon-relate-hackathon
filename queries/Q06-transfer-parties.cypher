// Q06 - who is named as a party to a transfer, where, when
// question: Who is named as a party to a transfer, on how many records, in which years?
// param: limit=30
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE r.kind = 'party'
RETURN n.name AS party, r.role AS role,
       count(DISTINCT m.name) AS records,
       collect(DISTINCT r.date_as_written)[..5] AS some_dates
ORDER BY records DESC
LIMIT $limit
