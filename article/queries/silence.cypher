// id: silence
// question: How is the king read, when he is read at all?
MATCH (m:Mention)-[:HAS_STRING]->(s:Name {name: "Raja of Buleleng"})
MATCH (m)-[:INTERPRETED_AS]->(t:Term)
RETURN s.name AS as_written, t.name AS read_as, count(DISTINCT m) AS mentions
ORDER BY read_as
