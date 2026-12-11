// N11 - what one colophon says
// id: N11
// act: 8
// shape: quote
// question: What does one colophon say?
// expectation: the colophon of dreamsea:1011, quoted as written
// reason: the record carries no colophon
// param: record=dreamsea:1011
MATCH (r:Record {name: $record})-[:HAS_COLOPHON]->(c:Colophon)
RETURN r.name AS record, c.name AS colophon_key, c.text_as_written AS colophon_as_written
LIMIT 5
