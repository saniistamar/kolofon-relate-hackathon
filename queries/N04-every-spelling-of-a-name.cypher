// N04 - which spellings resolve to one name, and why
// id: N04
// act: 3
// shape: tree
// question: Which spellings resolve to one name, and why?
// expectation: Crawford, Crawfurd, J. Crawfurd and John Crawdurd resolve to the hub, each with its heuristic and basis
// reason: the store holds no such name
// param: name=John Crawfurd
MATCH (n:Name {name: $name})
MATCH (a:Name)-[r1:FOLDS_TO|VARIANT_OF]->(n)
OPTIONAL MATCH (a)<-[:HAS_STRING]-(:Mention)<-[:MENTIONS]-(ra:Record)
RETURN "resolves_to" AS direction, a.name AS spelling, count(DISTINCT ra) AS records,
       r1.heuristic AS heuristic, r1.basis AS basis
UNION
MATCH (n:Name {name: $name})
OPTIONAL MATCH (n)<-[:HAS_STRING]-(:Mention)<-[:MENTIONS]-(rn:Record)
RETURN "the_name" AS direction, n.name AS spelling, count(DISTINCT rn) AS records,
       null AS heuristic, null AS basis
