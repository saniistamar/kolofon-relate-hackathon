// Q05 - manuscripts from a giver who holds a title
// question: Which manuscripts came from a giver who holds a title?
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE r.kind = 'party' AND r.role = 'transfer_from'
  AND (n.name CONTAINS 'Raja' OR n.name CONTAINS 'Sultan'
       OR n.name CONTAINS 'Panembahan' OR n.name CONTAINS 'Pangeran')
RETURN DISTINCT n.name AS giver, count(*) AS records
ORDER BY records DESC
