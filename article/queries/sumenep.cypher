// id: sumenep
// question: What are the manuscripts at Sumenep written on?
// empty: DREAMSEA holds no manuscript located at Sumenep
MATCH (r:Record)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(:Dataset {name: "dreamsea"})
MATCH (r)-[:LOCATED_IN]->(p:Name) WHERE p.name STARTS WITH "Sumenep"
RETURN coalesce(r.support, "not stated") AS support, count(DISTINCT r) AS manuscripts
ORDER BY manuscripts DESC, support
