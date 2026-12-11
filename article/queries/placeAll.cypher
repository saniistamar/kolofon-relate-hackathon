// id: placeAll
// question: How many records reach the place, by any spelling?
MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(n:Name)
WHERE n.name IN ["Sumanap", "Samanap", "Sumĕnĕp", "Sumenep"]
RETURN count(DISTINCT r) AS records
