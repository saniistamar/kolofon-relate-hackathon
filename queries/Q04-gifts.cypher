// Q04 - who gave, who received, and in what year
// id: Q04
// act: 2
// shape: rows
// question: Who gave, who received, and in what year?
// expectation: Add MS 12277 and Add MS 12278 hold the 1814 gift from the Raja of Buleleng to John Crawfurd
// reason: no record carries both a from_party and a to_party reading
MATCH (r:Record)-[:MENTIONS]->(mf:Mention)-[:INTERPRETED_AS]->(:Term {name: "from_party"})
MATCH (mf)-[:HAS_STRING]->(f:Name)
MATCH (r)-[:MENTIONS]->(mt:Mention)-[:INTERPRETED_AS]->(:Term {name: "to_party"})
MATCH (mt)-[:HAS_STRING]->(t:Name)
OPTIONAL MATCH (r)-[:MENTIONS]->(my:Mention)-[:INTERPRETED_AS]->(:Term {name: "date_as_written"})
OPTIONAL MATCH (my)-[:HAS_STRING]->(y:Name)
WITH r, f, t, collect(DISTINCT y.name)[..3] AS year
RETURN r.name AS record, f.name AS giver, t.name AS receiver, year
ORDER BY record
LIMIT 60
