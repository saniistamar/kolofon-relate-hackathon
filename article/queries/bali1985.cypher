// id: bali1985
// question: Which Balinese colophons say they were copied after 1950?
// empty: no Balinese colophon in DREAMSEA carries a date after 1950
MATCH (r:Record)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(:Dataset {name: "dreamsea"})
MATCH (r)-[:LOCATED_IN]->(p:Name) WHERE p.name IN ["Gianyar", "Denpasar (Bali)"]
MATCH (r)-[:HAS_COLOPHON]->(c:Colophon)
WHERE c.text_as_written =~ ".*(19[5-9][0-9]|20[0-9][0-9]).*"
RETURN DISTINCT r.name AS record, p.name AS place, r.support AS support, c.text_as_written AS colophon
ORDER BY record
