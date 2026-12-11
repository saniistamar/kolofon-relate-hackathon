// Q19 - a visitor asks for one place by one spelling
// id: Q19
// act: 5
// shape: rows
// question: A visitor says "my home of Madura". What comes back?
// expectation: the near spelling Mandura, several gazetteer identifiers, and the prose records
// reason: the store holds no such string
// param: place=Madura
MATCH (s:Name {name: $place})
OPTIONAL MATCH (g:Name)-[n1:GLOSS_OF|FOLDS_TO|VARIANT_OF]->(s)
OPTIONAL MATCH (q:Name)-[:CALLED]->(s)
OPTIONAL MATCH (m:Mention)-[:HAS_STRING]->(s)
OPTIONAL MATCH (a:Record)-[:MENTIONS]->(m)
WITH s, collect(DISTINCT g.name) AS near_spellings, collect(DISTINCT type(n1)) AS joined_by,
     collect(DISTINCT q.name) AS identifiers, count(DISTINCT a) AS prose_records
RETURN s.name AS asked, near_spellings, joined_by, identifiers, prose_records
LIMIT 10
