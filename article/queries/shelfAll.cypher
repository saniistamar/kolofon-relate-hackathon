// id: shelfAll
// question: How many records of the catalogue are there?
MATCH (r:Record)
WHERE r.name STARTS WITH "british-library:"
RETURN count(DISTINCT r) AS records
