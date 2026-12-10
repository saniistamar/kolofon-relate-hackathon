// Q17 - colophons that date themselves on two calendars
// question: Which colophons date themselves on two calendars?
// param: limit=30
MATCH (m:Manuscript)-[r:COPIED_BY|COPIED_AT]->(t)
WHERE r.dateGregorian IS NOT NULL AND r.dateNative IS NOT NULL
RETURN m.name AS record, labels(t)[0] AS to_kind, t.name AS to_name,
       r.dateGregorian AS gregorian, r.dateNative AS native_date
LIMIT $limit
