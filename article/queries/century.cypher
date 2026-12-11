// id: century
// question: Where were the manuscripts of this century copied?
// empty: DREAMSEA dates no manuscript to this century
MATCH (r:Record)-[:READ_FROM]->(t:Table {name: "dreamsea:dreamsea_detail"})
WHERE r.copied_on_gregorian =~ "20[0-9][0-9].*"
OPTIONAL MATCH (r)-[:LOCATED_IN {level: "city_province"}]->(c:Name)
RETURN coalesce(c.name, "not stated") AS place, count(DISTINCT r) AS copies,
       count(DISTINCT CASE WHEN toLower(r.support) CONTAINS "palm" THEN r END) AS on_palm,
       min(substring(r.copied_on_gregorian, 0, 4)) AS first, max(substring(r.copied_on_gregorian, 0, 4)) AS last
ORDER BY copies DESC, place
