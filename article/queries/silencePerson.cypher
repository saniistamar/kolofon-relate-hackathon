// id: silencePerson
// question: Is the king read as a person?
// empty: no record reads the king's title as a person
MATCH (m:Mention)-[:HAS_STRING]->(s:Name {name: "Raja of Buleleng"}),
      (m)-[:INTERPRETED_AS]->(t:Term {name: "persons"})
RETURN s.name AS as_written, t.name AS read_as
