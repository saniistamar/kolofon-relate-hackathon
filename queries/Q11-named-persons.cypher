// Q11 - every person a record names, on the records of the purchase
// id: Q11
// act: 7
// shape: rows
// question: Every person a record names, and in what role
// expectation: the persons readings of the 1842 purchase records, Crawfurd apart
// rule: the purchase records are those whose prose names the verb Purchased and the year 1842
// reason: no record of the purchase carries a persons reading
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "persons"})
MATCH (m)-[:HAS_STRING]->(s:Name)
WHERE (r)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(:Name {name: "Purchased"})
  AND (r)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(:Name {name: "1842"})
RETURN r.name AS record, m.field AS field, s.name AS person
ORDER BY record, person
LIMIT 80
