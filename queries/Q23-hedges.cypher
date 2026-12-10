// Q23 - what a record says it does not know
// question: What does a record say it does not know?
// param: limit=25
MATCH (m:Manuscript)-[r:SAID_TO_BE]->(t:Text)
RETURN r.as_printed AS hedge, count(*) AS records
ORDER BY records DESC
LIMIT $limit
