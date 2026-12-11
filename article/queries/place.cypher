// id: place
// question: How does a spelling become a place?
MATCH (n:Name) WHERE n.name IN ["Sumanap", "Samanap", "Sumĕnĕp", "Sumenep"]
OPTIONAL MATCH (n)-[l:GLOSS_OF|FOLDS_TO]->(m:Name)
OPTIONAL MATCH (r:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(n)
RETURN n.name AS spelling, type(l) AS lead, m.name AS leads_to, count(DISTINCT r) AS records
ORDER BY spelling, leads_to
