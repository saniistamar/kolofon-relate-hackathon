// Q14 - what texts does a manuscript contain
// id: Q14
// act: 1
// shape: rows
// question: What texts does a manuscript contain?
// expectation: the law book returns as TITLED; a DREAMSEA record would return its items as CONTAINS
// reason: the record holds neither a title nor an item list in the store
// param: record=british-library:Add MS 12277
MATCH (r:Record {name: $record})-[rel:TITLED|CONTAINS]->(n:Name)
RETURN type(rel) AS how, n.name AS text
ORDER BY how, text
LIMIT 60
