// Q20 - what happened at one place in one year
// id: Q20
// act: 5
// shape: rows
// question: What happened at one place in one year?
// expectation: Add MS 12336 names Sumenep and 1814 together; the panel cuts the sentence around the place
// reason: no record names both the place and the year
// param: place=Sumenep
// param: year=1814
MATCH (r:Record)-[:MENTIONS]->(mp:Mention)-[:HAS_STRING]->(p:Name {name: $place})
MATCH (r)-[:MENTIONS]->(my:Mention)-[:HAS_STRING]->(y:Name {name: $year})
RETURN DISTINCT r.name AS record, mp.field AS field, mp.start AS place_start, mp.end AS place_end,
       p.name AS place_as_written, y.name AS year_as_written
ORDER BY record, place_start
LIMIT 40
