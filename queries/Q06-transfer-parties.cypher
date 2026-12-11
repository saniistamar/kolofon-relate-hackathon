// Q06 - who is named as a party to a transfer, on how many records, in which years
// id: Q06
// act: 7
// shape: rows
// question: Who is named as a party to a transfer, on how many records, in which years?
// expectation: John Crawfurd and the Mackenzie collection lead; the years come from the same field
// reason: no record carries a persons or party reading
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(t:Term)
WHERE t.name IN ["persons", "from_party", "to_party"]
MATCH (m)-[:HAS_STRING]->(s:Name)
OPTIONAL MATCH (r)-[:MENTIONS]->(md:Mention)-[:HAS_STRING]->(y:Name)
WHERE (md)-[:INTERPRETED_AS]->(:Term {name: "date_as_written"}) AND md.field = m.field
WITH s.name AS party, t.name AS role, count(DISTINCT r) AS records, collect(DISTINCT y.name) AS years
RETURN party, role, records, years[..8] AS years_in_the_field
ORDER BY records DESC
LIMIT 25
