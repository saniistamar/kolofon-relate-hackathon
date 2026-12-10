// Q10 - every record that names one string: the mention block
// question: Every record that names X: the sentence, the field, the source, the dataset
// param: who=John Crawfurd
// param: limit=50
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name {name: $who})
RETURN m.name AS record, m.dataset AS dataset, r.role AS role, r.kind AS kind,
       r.field AS field, r.sentence AS sentence
LIMIT $limit
