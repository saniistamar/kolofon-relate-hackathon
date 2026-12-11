// id: works
// question: Which works sit in three or more datasets?
// empty: no work is held by records of three datasets
MATCH (r:Record)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(d:Dataset)
MATCH (r)-[:TITLED|CONTAINS]->(n:Name)
WITH n.name AS work, collect(DISTINCT d.name) AS datasets, count(DISTINCT d.name) AS held
WHERE held >= 3
RETURN work, datasets ORDER BY work
