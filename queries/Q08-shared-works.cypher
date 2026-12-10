// Q08 - works held by three or more datasets
// question: Which works are in three or more datasets?
// param: limit=25
MATCH (m:Manuscript)-[:CONTAINS]->(t:Text)
WITH t, collect(DISTINCT m.dataset) AS datasets,
     count(DISTINCT m.name) AS manuscripts
WHERE size(datasets) >= 3
RETURN t.name AS work, datasets, manuscripts
ORDER BY manuscripts DESC
LIMIT $limit
