// Q02 - the finder: clusters of records that reach one another every way
// id: Q02
// act: 4
// shape: list
// question: Which clusters of records reach one another every way? The finder
// expectation: exactly one cluster: the three records of the law book
// reason: no cluster of three records reaches one another through cited shelfmarks
MATCH (a:Record)-[:MENTIONS]->(m1:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m1)-[:HAS_STRING]->(s1:Name)-[:FORMS_TO*0..1]->(i1:Name)<-[:IDENTIFIED_BY]-(b:Record)
WHERE b <> a
MATCH (b)-[:MENTIONS]->(m2:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m2)-[:HAS_STRING]->(s2:Name)-[:FORMS_TO*0..1]->(i2:Name)<-[:IDENTIFIED_BY]-(c:Record)
WHERE c <> a AND c <> b
MATCH (c)-[:MENTIONS]->(m3:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m3)-[:HAS_STRING]->(s3:Name)-[:FORMS_TO*0..1]->(i3:Name)<-[:IDENTIFIED_BY]-(a)
WHERE a.name < b.name AND a.name < c.name
RETURN DISTINCT a.name AS one, b.name AS two, c.name AS three
LIMIT 10
