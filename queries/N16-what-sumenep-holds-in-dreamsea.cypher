// N16 - what the manuscripts at Sumenep hold
// id: N16
// act: 10
// shape: rows
// question: What do the manuscripts at Sumenep hold?
// expectation: 59 records; the epic and the law book counts are zero on every row
// rule: the two counts ride the fold: a title counts when it, or a name that folds to it, is the epic or the law book
// reason: no DREAMSEA record sits at this place
// param: place=Sumenep
// param: epic=Ramayana
// param: law_book=Kutāra Mānawa
MATCH (r:Record)-[:LOCATED_IN]->(n:Name)
WHERE r.name STARTS WITH "dreamsea:" AND n.name CONTAINS $place
OPTIONAL MATCH (r)-[:CONTAINS]->(x:Name)
WITH r, n, collect(DISTINCT x.name)[..4] AS items
OPTIONAL MATCH (r)-[:HAS_SUBJECT]->(sub:Name)
WITH r, n, items, collect(DISTINCT sub.name)[..3] AS subjects
OPTIONAL MATCH (r)-[:CONTAINS|TITLED]->(e:Name)-[:FOLDS_TO*0..1]->(:Name {name: $epic})
WITH r, n, items, subjects, count(DISTINCT e) AS epic_titles
OPTIONAL MATCH (r)-[:CONTAINS|TITLED]->(w:Name)-[:FOLDS_TO*0..1]->(:Name {name: $law_book})
WITH r, n, items, subjects, epic_titles, count(DISTINCT w) AS law_book_titles
RETURN r.name AS record, r.copied_on_gregorian AS copied_on, n.name AS located_in,
       items, subjects, epic_titles, law_book_titles
ORDER BY record
LIMIT 60
