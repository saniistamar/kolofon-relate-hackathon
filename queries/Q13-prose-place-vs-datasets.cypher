// Q13 - records naming a place where another dataset holds manuscripts
// question: Which records name a place that another dataset holds manuscripts from?
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE r.kind = 'place'
MATCH (p:Place {name: n.name})<-[:LOCATED_AT]-(other:Manuscript)
WHERE other.dataset <> m.dataset
RETURN DISTINCT n.name AS place,
       count(DISTINCT m.name) AS records_naming_it,
       count(DISTINCT other.name) AS manuscripts_there
ORDER BY manuscripts_there DESC
LIMIT 25
