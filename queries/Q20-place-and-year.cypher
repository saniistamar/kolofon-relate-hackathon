// Q20 - what happened at one place in one year
// question: What happened at one place between two years?
// param: which=Sumenep
// param: year=1814
// param: limit=30
// $which substitutes as a quoted string; $year sits inside single
// quotes because a number substitutes bare, and the year must stay a
// string for CONTAINS
MATCH (m:Manuscript)-[r:MENTIONS]->(n:Name)
WHERE n.name CONTAINS $which AND r.dateAsWritten CONTAINS '$year'
RETURN m.name AS record, n.name AS place, r.verb AS verb,
       r.dateAsWritten AS date_as_written, r.sentence AS sentence
LIMIT $limit
