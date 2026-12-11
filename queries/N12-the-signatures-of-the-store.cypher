// N12 - what the store uses each string as
// id: N12
// act: 9
// shape: rows
// question: What does the store use each string as?
// expectation: the title use leads over twenty thousand names; the party and verb uses follow
// reason: no string carries a use
MATCH (n:Name)-[:USED_AS]->(t:Term)
WITH t.name AS used_as, count(n) AS names, collect(n.name)[..3] AS examples
RETURN used_as, names, examples
ORDER BY names DESC
LIMIT 30
