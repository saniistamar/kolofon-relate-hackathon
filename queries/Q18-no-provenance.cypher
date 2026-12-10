// Q18 - manuscripts that carry no provenance at all
// question: Which manuscripts carry no provenance at all?
// param: limit=50
MATCH (m:Manuscript)
WHERE m.dataset = 'british-library'
  AND NOT (m)-[:MENTIONS]->()
  AND NOT (m)-[:CITES]->()
  AND NOT (m)-[:SAID_TO_BE]->()
  AND NOT (m)-[:SAME_HAND]->()
  AND NOT (m)-[:COPIED_BY]->()
RETURN m.name AS record
LIMIT $limit
