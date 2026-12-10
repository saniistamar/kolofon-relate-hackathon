// Q19 - a visitor says "my home of Madura"
// question: A visitor says "my home of Madura". What comes back?
// param: which=Madura
MATCH (m:Manuscript)-[r]->(n)
WHERE n.name = $which
RETURN labels(n)[0] AS kind, type(r) AS via, m.dataset AS dataset,
       count(DISTINCT m.name) AS records
ORDER BY records DESC
LIMIT 20
