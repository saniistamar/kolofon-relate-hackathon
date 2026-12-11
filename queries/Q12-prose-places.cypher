// Q12 - every place the prose of the records names
// id: Q12
// act: 5
// shape: rows
// question: Every place the prose of the records names
// expectation: Yogyakarta, Java and Aceh lead; the count is by record
// reason: no mention carries a places reading
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "places"})
MATCH (m)-[:HAS_STRING]->(s:Name)
RETURN s.name AS place, count(DISTINCT r) AS records
ORDER BY records DESC, place
LIMIT 40
