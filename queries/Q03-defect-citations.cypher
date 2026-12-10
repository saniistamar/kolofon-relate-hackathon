// Q03 - a record that says a note on another belongs elsewhere
// question: Which record says a note on another belongs elsewhere?
MATCH (a:Manuscript)-[r:CITES]->(b:Manuscript)
WHERE r.defect IS NOT NULL
RETURN a.name AS from_record, b.name AS cited, r.defect AS defect_as_printed
