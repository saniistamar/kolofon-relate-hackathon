// Q17 - which manuscripts date their copying on two calendars
// id: Q17
// act: 8
// shape: rows
// question: Which manuscripts date their copying on two calendars?
// expectation: about 3,595 DREAMSEA records carry both dates; the first forty stand for the field
// reason: no record carries both dates as its dataset prints them
MATCH (r:Record)
WHERE r.copied_on_gregorian IS NOT NULL AND r.copied_on_native IS NOT NULL
RETURN r.name AS record, r.copied_on_gregorian AS copied_on_gregorian, r.copied_on_native AS copied_on_native
ORDER BY record
LIMIT 40
