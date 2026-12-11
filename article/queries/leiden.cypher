// id: leiden
// question: What does the Leiden shelfmark reach?
MATCH (r:Record {name: "british-library:Add MS 12277"})-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(s:Name)
WHERE s.name CONTAINS "Leiden"
OPTIONAL MATCH (s)-[l]->(n:Name)
RETURN s.name AS string, m.field AS field, type(l) AS lead, n.name AS reaches
