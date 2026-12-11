// id: both
// question: Does one record name Crawfurd and Mackenzie together?
// empty: no record names the two collectors together
MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(c:Name),
      (r)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(k:Name)
WHERE c.name CONTAINS "Crawfurd" AND k.name CONTAINS "Mackenzie"
RETURN r.name AS record
