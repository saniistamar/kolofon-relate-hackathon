// Q20 - what happened at one place in one year
// question: What happened at one place between two years?
// param: which=Sumenep
// param: year=1814
// param: limit=30
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE n.name CONTAINS $which AND r.date_as_written CONTAINS $year
RETURN m.name AS record, n.name AS place, r.verb AS verb,
       r.date_as_written AS date_as_written, r.sentence AS sentence
LIMIT $limit
