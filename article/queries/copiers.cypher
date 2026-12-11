// id: copiers
// question: How many copyists and sponsors does DREAMSEA name?
MATCH (r:Record)-[:READ_FROM]->(t:Table {name: "dreamsea:dreamsea_detail"})
WITH count(DISTINCT r) AS manuscripts
MATCH (r:Record)-[:READ_FROM]->(t:Table {name: "dreamsea:dreamsea_detail"})
MATCH (r)-[:COPIED_BY]->(c:Name)
WITH manuscripts, count(DISTINCT c) AS copyists, count(DISTINCT r) AS copied
MATCH (r:Record)-[:READ_FROM]->(t:Table {name: "dreamsea:dreamsea_detail"})
MATCH (r)-[:SPONSORED_BY]->(s:Name)
WITH manuscripts, copyists, copied, count(DISTINCT s) AS sponsors, count(DISTINCT r) AS sponsored
MATCH (r:Record)-[:READ_FROM]->(t:Table {name: "dreamsea:dreamsea_detail"})
OPTIONAL MATCH (r)-[:HAS_COLOPHON]->(co:Colophon)
RETURN manuscripts, copyists, copied, sponsors, sponsored, count(DISTINCT co) AS colophons
