// id: scripts
// question: What is written on the shelf?
MATCH (r:Record)-[:MENTIONS]->(:Mention {field: "source_of_acquisition"})-[:HAS_STRING]->(:Name {name: "Purchased"}),
      (r)-[:MENTIONS]->(:Mention {field: "source_of_acquisition"})-[:HAS_STRING]->(:Name {name: "John Crawfurd"}),
      (r)-[:MENTIONS]->(:Mention {field: "source_of_acquisition"})-[:HAS_STRING]->(:Name {name: "1842"})
MATCH (r)-[:IN_SCRIPT]->(s:Name)
RETURN s.name AS script, count(DISTINCT r) AS records
ORDER BY records DESC, script
