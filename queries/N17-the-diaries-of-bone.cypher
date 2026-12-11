// N17 - which records are the diaries of the court of Bone
// id: N17
// act: 7
// shape: rows
// question: Which records are the diaries of the court of Bone?
// expectation: two records, each titled with Diary and Bone, with the works that describe them
// reason: no title holds both words
// param: word_one=Diary
// param: word_two=Bone
MATCH (r:Record)-[:TITLED]->(n:Name)
WHERE n.name CONTAINS $word_one AND n.name CONTAINS $word_two
OPTIONAL MATCH (r)-[:DESCRIBED_IN]->(p:Publication)
OPTIONAL MATCH (r)-[:IN_SCRIPT]->(sc:Name)
RETURN r.name AS record, n.name AS title, collect(DISTINCT p.name)[..2] AS described_in,
       collect(DISTINCT sc.name) AS scripts
ORDER BY record
LIMIT 20
