// Q15 - who copied a text, when and where, by its own ending
// question: Who copied a text, when and where, by its own ending?
// param: limit=50
MATCH (m:Manuscript)-[r:COPIED_BY]->(n:Name)
RETURN m.name AS record, n.name AS copyist, r.date_gregorian AS gregorian,
       r.date_native AS native_date, r.field AS field
LIMIT $limit
