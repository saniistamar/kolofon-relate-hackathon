// Q17 - colophons that date themselves on two calendars
// question: Which colophons date themselves on two calendars?
// param: limit=30
MATCH (m:Manuscript)-[r:COPIED_BY|COPIED_AT]->(t)
WHERE r.date_gregorian IS NOT NULL AND r.date_native IS NOT NULL
RETURN m.name AS record, labels(t)[0] AS to_kind, t.name AS to_name,
       r.date_gregorian AS gregorian, r.date_native AS native_date
LIMIT $limit
