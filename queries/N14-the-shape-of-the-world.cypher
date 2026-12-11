// N14 - what is in the store, by dataset and by country
// id: N14
// act: 9
// shape: bars
// question: What is in the store, by dataset and by country?
// expectation: DREAMSEA over five countries; the Library and the Wikisource carry no country column
// reason: the store holds no records
MATCH (r:Record)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(d:Dataset)
OPTIONAL MATCH (r)-[l:LOCATED_IN]->(c:Name)
WHERE l.level = "country"
RETURN d.name AS dataset, c.name AS country, count(DISTINCT r) AS records
ORDER BY dataset, country
LIMIT 40
