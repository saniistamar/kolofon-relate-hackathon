// id: placeId
// question: Which identifier does the gazetteer give the place?
MATCH (q:Name)-[:CALLED]->(n:Name {name: "Sumenep"})
RETURN q.name AS identifier, n.name AS label
