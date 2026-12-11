// id: strangerJoin
// question: Does any record write the two Crawfords together?
// empty: no record writes Lord Crawford beside the collector
MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(a:Name),
      (r)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(b:Name)
WHERE a.name = "Lord Crawford" AND b.name CONTAINS "Crawfurd"
RETURN r.name AS record
