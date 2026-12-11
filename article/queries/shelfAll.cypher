// id: shelfAll
// question: How many records of the archive are there?
MATCH (r:Record)
WHERE r.name STARTS WITH "british-library:"
RETURN count(DISTINCT r) AS records
