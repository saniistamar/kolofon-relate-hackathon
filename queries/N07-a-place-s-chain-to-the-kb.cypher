// N07 - how a spelling reaches an identifier
// id: N07
// act: 5
// shape: chain
// question: How does a spelling reach an identifier?
// expectation: Sumanap is glossed by Sumenep's diacritic spelling, which folds to the gazetteer label that Q11773508 is called by
// reason: the store holds no chain from this word to an identifier
// param: word=Sumanap
MATCH (w:Name {name: $word})<-[:GLOSS_OF]-(g:Name)
OPTIONAL MATCH (g)<-[:FOLDS_TO]-(l:Name)
OPTIONAL MATCH (q:Name)-[:CALLED]->(l)
WITH w, g, l, collect(DISTINCT q.name) AS identifiers, count(DISTINCT q) AS identifiers_found
RETURN w.name AS as_written, g.name AS gloss, l.name AS folded, identifiers_found, identifiers
LIMIT 10
