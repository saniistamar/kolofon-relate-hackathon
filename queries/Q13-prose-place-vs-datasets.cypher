// Q13 - records naming a place where another dataset holds manuscripts
// question: Which records name a place that another dataset holds manuscripts from?
// the mentions aggregate first, so the LOCATED_AT join runs once per
// place, not once per mention row
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE r.kind = 'place'
WITH n.name AS place,
     count(DISTINCT m) AS records_naming_it,
     collect(DISTINCT m.dataset) AS namingDatasets
MATCH (p:Place {name: place})<-[:LOCATED_AT]-(other:Manuscript)
WITH place, records_naming_it, namingDatasets,
     count(DISTINCT other) AS allThere,
     count(DISTINCT CASE WHEN namingDatasets[0] = other.dataset THEN other.name END) AS sameDatasetThere
RETURN place,
       records_naming_it,
       CASE WHEN size(namingDatasets) = 1
            THEN allThere - sameDatasetThere
            ELSE allThere
       END AS manuscripts_there
ORDER BY manuscripts_there DESC
LIMIT 25
