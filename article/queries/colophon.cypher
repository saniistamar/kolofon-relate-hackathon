// id: colophon
// question: What does one Balinese colophon say, and what was read in it?
MATCH (r:Record {name: "dreamsea:1727"})-[:HAS_COLOPHON]->(c:Colophon)
OPTIONAL MATCH (r)-[:LOCATED_IN]->(p:Name)
OPTIONAL MATCH (r)-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(n:Name)
OPTIONAL MATCH (m)-[:INTERPRETED_AS]->(t:Term)
RETURN c.text_as_written AS colophon, r.support AS support, collect(DISTINCT p.name) AS places, m.field AS field, m.start AS at, m.end AS till, n.name AS string, collect(DISTINCT t.name) AS read_as, r.copied_on_gregorian AS copied, r.copied_on_native AS native
ORDER BY field, at
