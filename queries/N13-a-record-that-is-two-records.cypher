// N13 - which records of two datasets share an identifier
// id: N13
// act: 9
// shape: pair
// question: Which records of two datasets share an identifier?
// expectation: six Wikidata records carry a Library identifier as printed
// reason: no identifier is held by records of two datasets
MATCH (i:Name)<-[:IDENTIFIED_BY]-(a:Record)-[:READ_FROM]->(t1:Table)-[:TABLE_OF]->(d1:Dataset),
      (i)<-[:IDENTIFIED_BY]-(b:Record)-[:READ_FROM]->(t2:Table)-[:TABLE_OF]->(d2:Dataset)
WHERE d1.name < d2.name
RETURN DISTINCT i.name AS identifier, a.name AS record_one, d1.name AS dataset_one,
       b.name AS record_two, d2.name AS dataset_two
ORDER BY identifier
LIMIT 30
