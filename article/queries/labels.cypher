// id: labels
// question: What does the store hold, by kind of node?
MATCH (n) RETURN labels(n)[0] AS kind, count(n) AS n ORDER BY n DESC
