// id: cycles
// question: Which records cite one another, round?
MATCH (a:Record)-[:MENTIONS]->(m1:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m1)-[:HAS_STRING]->(:Name)-[:FORMS_TO*0..1]->(:Name)<-[:IDENTIFIED_BY]-(b:Record)
WHERE b <> a
MATCH (b)-[:MENTIONS]->(m2:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m2)-[:HAS_STRING]->(:Name)-[:FORMS_TO*0..1]->(:Name)<-[:IDENTIFIED_BY]-(c:Record)
WHERE c <> a AND c <> b
MATCH (c)-[:MENTIONS]->(m3:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m3)-[:HAS_STRING]->(:Name)-[:FORMS_TO*0..1]->(:Name)<-[:IDENTIFIED_BY]-(a)
WHERE a.name < b.name AND b.name < c.name
RETURN DISTINCT a.name AS one, b.name AS two, c.name AS three
LIMIT 10
