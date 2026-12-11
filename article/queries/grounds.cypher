// id: grounds
// question: What vouches for a spelling?
MATCH (v:Name)-[:VARIANT_OF]->(hub:Name {name: "John Crawfurd"})
MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(v)
MATCH (r)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(hub)
RETURN v.name AS spelling, r.name AS record
ORDER BY spelling, record
