// Q16 - manuscripts the catalogue says share a scribe
// question: Which manuscripts share a scribe?
MATCH (a:Manuscript)-[r:SAME_HAND]->(b:Manuscript)
RETURN a.name AS one, r.sentence AS sentence, b.name AS other
