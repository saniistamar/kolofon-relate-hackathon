// N10 - which spellings of a copyist resolve, and why
// id: N10
// act: 8
// shape: tree
// question: Which spellings of a copyist resolve, and why?
// expectation: the abbot of Vat Hat Khò holds three spellings, joined by the fold; Liem's two spellings hold no lead yet
// reason: the store holds no such copyist
// param: copyist=Sathu Phò Foei, abbot of Vat Hat Khò
MATCH (n:Name {name: $copyist})
OPTIONAL MATCH (n)<-[:COPIED_BY]-(r:Record)
WITH n, count(DISTINCT r) AS records
OPTIONAL MATCH (a:Name)-[f1:FOLDS_TO|VARIANT_OF]->(n)
OPTIONAL MATCH (n)-[f2:FOLDS_TO|VARIANT_OF]->(b:Name)
RETURN n.name AS spelling, records, collect(DISTINCT a.name) AS resolves_in,
       collect(DISTINCT f1.basis) AS why_in, collect(DISTINCT b.name) AS resolves_to,
       collect(DISTINCT f2.basis) AS why_to
LIMIT 10
