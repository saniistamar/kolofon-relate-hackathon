// id: purchase
// question: What happened to the books next?
MATCH (r:Record)-[:MENTIONS]->(m:Mention {field: "source_of_acquisition"})-[:HAS_STRING]->(n:Name)
WHERE r.name IN ["british-library:Add MS 12277", "british-library:Add MS 12278"]
RETURN r.name AS record, m.start AS at, n.name AS name
ORDER BY record, at
