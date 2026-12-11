// id: origin
// question: Where does the Library say its manuscripts came from?
MATCH (r:Record) WHERE r.name STARTS WITH "british-library:"
OPTIONAL MATCH (r)-[:ORIGINATED_IN]->(n:Name)
RETURN coalesce(n.name, "not stated") AS place, count(DISTINCT r) AS records
ORDER BY records DESC, place
