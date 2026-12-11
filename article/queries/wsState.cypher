// id: wsState
// question: How far has the Wikisource proofread its leaves?
MATCH (p:Page)
RETURN CASE p.level WHEN "4" THEN "validated" WHEN "3" THEN "proofread" WHEN "2" THEN "problematic" WHEN "1" THEN "not proofread" ELSE "without text" END AS state, count(p) AS leaves
ORDER BY leaves DESC
