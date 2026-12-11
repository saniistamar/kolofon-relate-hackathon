// N06 - which shelfmark in the prose reaches which record
// id: N06
// act: 4
// shape: pair
// question: Which shelfmark in the prose reaches which record?
// expectation: the de-form of the 12321 shelfmark, cited by Add MS 12277, reaches the record of Add MS 12321
// reason: no mention carries this shelfmark, or it reaches no record
// param: cited_as=Add. MS 12321
MATCH (s:Name {name: $cited_as})-[:FORMS_TO]->(i:Name)
MATCH (m:Mention)-[:HAS_STRING]->(s)
MATCH (r:Record)-[:MENTIONS]->(m)
MATCH (t:Record)-[:IDENTIFIED_BY]->(i)
RETURN r.name AS citing_record, m.field AS field, m.start AS place_start, m.end AS place_end,
       s.name AS cited_as, i.name AS identifier, t.name AS reaches
ORDER BY citing_record, place_start
LIMIT 20
