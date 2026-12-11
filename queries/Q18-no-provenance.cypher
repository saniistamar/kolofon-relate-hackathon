// Q18 - which manuscripts carry no provenance at all
// id: Q18
// act: 7
// shape: rows
// question: Which manuscripts carry no provenance at all?
// expectation: about 21 Library records; the value is the count of these rows
// rule: a Library record with no mention at all in its two provenance fields, custodial_history and source_of_acquisition
// reason: every Library record carries a mention in a provenance field
MATCH (r:Record)
WHERE r.name STARTS WITH "british-library:"
  AND NOT ((r)-[:MENTIONS]->(:Mention {field: "custodial_history"}))
  AND NOT ((r)-[:MENTIONS]->(:Mention {field: "source_of_acquisition"}))
RETURN r.name AS record
ORDER BY record
LIMIT 100
