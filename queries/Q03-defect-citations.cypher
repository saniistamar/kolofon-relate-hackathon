// Q03 - which record says that a note on another belongs elsewhere
// id: Q03
// act: 4
// shape: quote
// question: Which record says that a note on another belongs elsewhere?
// expectation: Add MS 12321 and Add MS 12336 say it of each other, each with its place
// reason: no cited shelfmark in the prose reaches another record's identifier
MATCH (a:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m)-[:HAS_STRING]->(s:Name)
MATCH (s)-[:FORMS_TO*0..1]->(i:Name)<-[:IDENTIFIED_BY]-(b:Record)
WHERE a <> b
RETURN DISTINCT a.name AS record, m.field AS field, m.start AS place_start, m.end AS place_end,
       s.name AS cited_as, b.name AS belongs_to
ORDER BY record, place_start
LIMIT 30
