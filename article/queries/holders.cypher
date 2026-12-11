// id: holders
// question: Who keeps the palm-leaf manuscripts Wikidata knows?
// empty: Wikidata names no keeper of a palm-leaf manuscript
MATCH (r:Record)-[:READ_FROM]->(:Table)-[:TABLE_OF]->(:Dataset {name: "wikidata"})
MATCH (r)-[:HELD_BY]->(h:Name)
RETURN h.name AS holder, count(DISTINCT r) AS items ORDER BY items DESC, holder
