// id: relations
// question: How many relations join them?
MATCH ()-[e]->() RETURN count(e) AS relations, count(DISTINCT type(e)) AS kinds
