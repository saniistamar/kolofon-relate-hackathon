// id: titles
// question: Which datasets hold a title that carries the name of the epic or the code?
// empty: no record is titled with the epic or the code
MATCH (r:Record)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(d:Dataset)
MATCH (r)-[:TITLED|CONTAINS]->(n:Name)
WITH r, d.name AS dataset, n.name AS title,
     toLower(n.name) CONTAINS "ramayana" OR toLower(n.name) CONTAINS "rāmāyaṇa"
     OR ((toLower(n.name) CONTAINS "kut" OR toLower(n.name) CONTAINS "kuṭ" OR toLower(n.name) CONTAINS "kun" OR toLower(n.name) CONTAINS "cun")
         AND (toLower(n.name) CONTAINS "manawa" OR toLower(n.name) CONTAINS "mānawa")) AS named
WHERE named
RETURN dataset, count(DISTINCT r) AS records, collect(DISTINCT title) AS titles
ORDER BY records DESC
