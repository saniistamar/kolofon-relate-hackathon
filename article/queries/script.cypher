// id: script
// question: What does the catalogue file about the two books?
MATCH (r:Record)-[e:WRITTEN_IN|IN_SCRIPT|TITLED]->(n:Name)
WHERE r.name IN ["british-library:Add MS 12277", "british-library:Add MS 12278"]
RETURN r.name AS record, type(e) AS relation, n.name AS name
ORDER BY record, relation
