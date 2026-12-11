// id: rulers
// question: Who are the rulers, as the catalogue writes them?
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(t:Name)
WHERE t.name IN ["Raja of Buleleng", "Prince of Sumanap", "Panembahan of Sumenep"]
OPTIONAL MATCH (m)-[:INTERPRETED_AS]->(x:Term)
RETURN t.name AS title, r.name AS record, collect(DISTINCT x.name) AS read_as
ORDER BY title, record
