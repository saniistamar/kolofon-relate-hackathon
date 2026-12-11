// id: notes
// question: Which note is on which book?
MATCH (a:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m)-[:HAS_STRING]->(s:Name)-[:FORMS_TO*0..1]->(i:Name)<-[:IDENTIFIED_BY]-(b:Record)
WHERE a.name IN ["british-library:Add MS 12277", "british-library:Add MS 12321", "british-library:Add MS 12336"]
  AND b <> a
RETURN a.name AS from_record, s.name AS cited_as, b.name AS to_record
ORDER BY from_record, to_record
