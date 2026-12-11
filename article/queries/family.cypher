// id: family
// question: Which spellings are held to one man?
MATCH (hub:Name {name: "John Crawfurd"})
OPTIONAL MATCH (v:Name)-[:VARIANT_OF]->(hub)
OPTIONAL MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(v)
RETURN hub.name AS hub, v.name AS spelling, count(DISTINCT r) AS records
ORDER BY records DESC
