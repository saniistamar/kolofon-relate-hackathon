// N01 - what the store holds about one record
// id: N01
// act: 1
// shape: rows
// question: What does the store hold about one record?
// expectation: the relations of Add MS 12277 with their origin and field, and its mentions with their places
// reason: the store holds no such record
// param: record=british-library:Add MS 12277
MATCH (r:Record {name: $record})-[rel]->(x)
OPTIONAL MATCH (x)-[:HAS_STRING]->(str:Name)
RETURN type(rel) AS kind, labels(x)[0] AS target_label, x.name AS target, rel.field AS field,
       rel.origin AS origin, x.start AS place_start, x.end AS place_end, str.name AS string
ORDER BY kind, target, place_start
LIMIT 200
