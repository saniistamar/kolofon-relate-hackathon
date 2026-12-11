// id: shelf
// question: How many records carry the purchase?
MATCH (r:Record)-[:MENTIONS]->(:Mention {field: "source_of_acquisition"})-[:HAS_STRING]->(:Name {name: "Purchased"}),
      (r)-[:MENTIONS]->(:Mention {field: "source_of_acquisition"})-[:HAS_STRING]->(:Name {name: "John Crawfurd"}),
      (r)-[:MENTIONS]->(:Mention {field: "source_of_acquisition"})-[:HAS_STRING]->(:Name {name: "1842"})
RETURN count(DISTINCT r) AS records
