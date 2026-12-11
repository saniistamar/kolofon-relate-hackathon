// Q10 - every record that names one string: the place, the field, the dataset
// id: Q10
// act: 2
// shape: list
// question: Every record that names X: the sentence, the field, the source, the dataset
// expectation: about 130 places where the hub is named, on about 127 records
// reason: no mention carries this string
// param: name=John Crawfurd
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(s:Name {name: $name})
MATCH (r)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(d:Dataset)
RETURN r.name AS record, d.name AS dataset, m.field AS field, m.start AS place_start, m.end AS place_end
ORDER BY record, field, place_start
LIMIT 200
