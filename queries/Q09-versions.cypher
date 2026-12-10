// Q09 - what a record calls a version, translation or copy of another
// question: Which texts does a record call a version, translation or copy of another?
// param: limit=50
MATCH (m:Manuscript)-[r:SAID_TO_BE]->(t:Text)
RETURN m.name AS record, r.as_printed AS said_as_printed, t.name AS of_text
LIMIT $limit
