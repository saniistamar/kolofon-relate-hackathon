// N03 - what the store dates in one year
// id: N03
// act: 2
// shape: rows
// question: What does the store date in one year?
// expectation: the readings of the gift year, the Library records whose date range holds it, and any DREAMSEA copying date that starts with it
// reason: nothing in the store carries this year
// param: year=1814
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:INTERPRETED_AS]->(:Term {name: "date_as_written"})
MATCH (m)-[:HAS_STRING]->(s:Name)
WHERE s.name CONTAINS $year
RETURN "a reading carries the year" AS kind, r.name AS record, s.name AS as_printed
LIMIT 30
UNION
MATCH (r:Record)
WHERE r.copied_on_gregorian STARTS WITH $year
RETURN "copied_on_gregorian" AS kind, r.name AS record, r.copied_on_gregorian AS as_printed
LIMIT 30
UNION
MATCH (r:Record)
WHERE r.date_range CONTAINS $year
RETURN "date_range" AS kind, r.name AS record, r.date_range AS as_printed
LIMIT 30
