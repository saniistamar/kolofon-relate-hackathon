// Q21 - which cited shelfmarks sit in a collection we have not read
// id: Q21
// act: 10
// shape: rows
// question: Which cited shelfmarks sit in a collection we have not read?
// expectation: the Leiden shelfmarks lead; a Leiden item is not in the store
// reason: every cited shelfmark reaches a record in the store
MATCH (a:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m)-[:HAS_STRING]->(s:Name)
WHERE NOT ((s)-[:FORMS_TO*0..1]->(:Name)<-[:IDENTIFIED_BY]-(:Record))
WITH s.name AS cited_shelfmark, collect(DISTINCT a.name) AS cited_by, count(DISTINCT a) AS citations
RETURN cited_shelfmark, citations, cited_by
ORDER BY citations DESC, cited_shelfmark
LIMIT 30
