// id: sumenepScript
// question: What scripts are the manuscripts at Sumenep written in?
MATCH (r:Record)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(:Dataset {name: "dreamsea"})
MATCH (r)-[:LOCATED_IN]->(p:Name) WHERE p.name STARTS WITH "Sumenep"
MATCH (r)-[:IN_SCRIPT]->(s:Name)
RETURN s.name AS script, count(DISTINCT r) AS manuscripts ORDER BY manuscripts DESC, script
