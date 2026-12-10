// Q07 - the copyists and where they wrote
// question: Which copyist wrote the most, where and when?
// param: limit=15
MATCH (m:Manuscript)-[r:COPIED_BY]->(n:Name)
RETURN n.name AS copyist, count(DISTINCT m.name) AS manuscripts,
       collect(DISTINCT r.date_gregorian)[..5] AS some_dates
ORDER BY manuscripts DESC
LIMIT $limit
