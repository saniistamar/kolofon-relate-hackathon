// id: archive
// question: What did each dataset give, beyond its records?
MATCH (r:Record)-[:READ_FROM]->(t:Table {name: "wikisource:wikisource_index"})
RETURN "Balinese Wikisource" AS dataset, "scans" AS gave, count(DISTINCT r) AS n
UNION ALL
MATCH (p:Page)
RETURN "Balinese Wikisource" AS dataset, "leaves" AS gave, count(p) AS n
UNION ALL
MATCH (r:Record)-[:HAS_COLOPHON]->(c:Colophon)
RETURN "DREAMSEA" AS dataset, "colophons" AS gave, count(DISTINCT c) AS n
UNION ALL
MATCH (r:Record)-[:READ_FROM]->(t:Table {name: "dreamsea:dreamsea_detail"})
MATCH (r)-[:COPIED_BY]->(c:Name)
RETURN "DREAMSEA" AS dataset, "copyists" AS gave, count(DISTINCT c) AS n
UNION ALL
MATCH (t:Table {name: "kb-gazetteer:kb_place"})
RETURN "KB gazetteer" AS dataset, "place names" AS gave, t.rows AS n
