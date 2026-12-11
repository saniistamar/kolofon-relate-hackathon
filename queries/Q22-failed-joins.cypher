// Q22 - which joins failed, and of which kind
// id: Q22
// act: 10
// shape: rows
// question: Which joins failed, and of which kind?
// expectation: two kinds: no identifier under the notation, and the notation reaches no record
// rule: a cited shelfmark join fails when the string reaches no identifier, by the literal or by its form
// reason: every cited shelfmark reaches an identifier
MATCH (a:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "cited_shelfmarks"})
MATCH (m)-[:HAS_STRING]->(s:Name)
WHERE NOT ((s)-[:FORMS_TO*0..1]->(:Name)<-[:IDENTIFIED_BY]-(:Record))
OPTIONAL MATCH (s)-[:FORMS_TO]->(f:Name)
WITH s, collect(DISTINCT f.name) AS forms, collect(DISTINCT a.name)[..5] AS cited_by
RETURN s.name AS string_as_written, size(forms) AS forms_in_the_notation,
       CASE WHEN size(forms) = 0 THEN "no identifier under the notation" ELSE "the notation reaches no record" END AS kind,
       cited_by
ORDER BY size(cited_by) DESC, string_as_written
LIMIT 30
