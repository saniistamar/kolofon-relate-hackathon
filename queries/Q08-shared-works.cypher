// Q08 - which works are in three or more datasets, after the fold
// id: Q08
// act: 6
// shape: rows
// question: Which works are in three or more datasets?
// expectation: a short list, the Balinese tutur titles among them, each with its datasets
// rule: a work is one Name, taken with every Name that folds to it; the datasets are those its records read from
// reason: no title or item title is held by records of three or more datasets
MATCH (r:Record)-[:TITLED|CONTAINS]->(n:Name)
MATCH (n)-[:FOLDS_TO*0..1]->(x:Name)
MATCH (r)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(d:Dataset)
WITH x, collect(DISTINCT d.name) AS datasets, count(DISTINCT r) AS records
WHERE size(datasets) >= 3
RETURN x.name AS work, datasets, records
ORDER BY records DESC, work
LIMIT 30
