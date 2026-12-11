// Q15 - who copied a text, when and where, by its own ending
// id: Q15
// act: 8
// shape: rows
// question: Who copied a text, when and where, by its own ending?
// expectation: DREAMSEA records with a copyist and a date, the colophon quoted whole
// reason: no record carries a copyist column and a date
MATCH (r:Record)-[:COPIED_BY]->(c:Name)
WHERE r.copied_on_gregorian IS NOT NULL
OPTIONAL MATCH (r)-[:COPIED_AT]->(p:Name)
OPTIONAL MATCH (r)-[:HAS_COLOPHON]->(col:Colophon)
RETURN r.name AS record, c.name AS copyist, r.copied_on_gregorian AS copied_on, p.name AS copied_at,
       col.text_as_written AS colophon_as_written
ORDER BY record
LIMIT 12
