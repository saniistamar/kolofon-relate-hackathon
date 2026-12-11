// N09 - how many records name the collector, under each rule
// id: N09
// act: 7
// shape: value
// question: How many records name the collector, under each rule?
// expectation: 121 by the sentence, 127 by a mention, and a few more once every spelling is in
// rule: the three counts are three rules. By the sentence: the record also names the verb Purchased and the year 1842. By a mention: any mention of the string. By a variant: the string or a name that joins it by the resolution layer.
// reason: the store holds no such name
// param: hub=John Crawfurd
MATCH (hub:Name {name: $hub})
OPTIONAL MATCH (r1:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(hub)
  WHERE (r1)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(:Name {name: "Purchased"})
    AND (r1)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(:Name {name: "1842"})
OPTIONAL MATCH (r2:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(hub)
OPTIONAL MATCH (h2:Name)-[:VARIANT_OF|GLOSS_OF|FOLDS_TO]->(hub)
OPTIONAL MATCH (r3:Record)-[:MENTIONS]->(:Mention)-[:HAS_STRING]->(h2)
RETURN count(DISTINCT r1) AS by_the_sentence, count(DISTINCT r2) AS by_a_mention,
       count(DISTINCT r3) AS by_a_variant
LIMIT 5
