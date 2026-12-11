// Q05 - which manuscripts came from a giver who holds a title
// id: Q05
// act: 5
// shape: rows
// question: Which manuscripts came from a giver who holds a title?
// expectation: about 89 records; the Raja of Buleleng and the Pangeran of Samanap are among the givers
// reason: no record carries both a from_party and a ruler_title reading
MATCH (r:Record)-[:MENTIONS]->(mf:Mention)-[:INTERPRETED_AS]->(:Term {name: "from_party"})
MATCH (mf)-[:HAS_STRING]->(g:Name)
MATCH (r)-[:MENTIONS]->(:Mention)-[:INTERPRETED_AS]->(:Term {name: "ruler_title"})
RETURN DISTINCT r.name AS record, g.name AS giver
ORDER BY record
LIMIT 90
