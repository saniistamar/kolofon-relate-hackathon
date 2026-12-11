// Q01 - which records reach one another through a shelfmark in their prose
// id: Q01
// act: 4
// shape: pair
// question: Which records reach one another through a shelfmark in their prose?
// expectation: the notes and the Cf. citations return rows; the three records of the law book are among them
// reason: no cited shelfmark reaches another record's identifier, by the literal or by its form
MATCH (a:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m)-[:HAS_STRING]->(s:Name)
MATCH (s)-[:FORMS_TO*0..1]->(i:Name)
MATCH (i)<-[:IDENTIFIED_BY]-(b:Record)
WHERE a <> b
RETURN DISTINCT a.name AS from_record, s.name AS cited_as, i.name AS identifier, b.name AS to_record
ORDER BY from_record, to_record
LIMIT 100
