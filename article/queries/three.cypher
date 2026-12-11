// id: three
// question: How many records name each collector?
MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(n:Name)
WHERE n.name CONTAINS "Crawfurd"
RETURN "Crawfurd" AS collector, count(DISTINCT r) AS records
UNION
MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(n:Name)
WHERE n.name CONTAINS "Mackenzie"
RETURN "Mackenzie" AS collector, count(DISTINCT r) AS records
UNION
MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(n:Name)
WHERE n.name CONTAINS "Raffles"
RETURN "Raffles" AS collector, count(DISTINCT r) AS records
