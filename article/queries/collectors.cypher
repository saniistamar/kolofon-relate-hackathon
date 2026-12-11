// id: collectors
// question: Who else reached that court?
MATCH (r:Record)-[:MENTIONS]->(m:Mention)-[:HAS_STRING]->(n:Name)
WHERE r.name IN ["british-library:Add MS 12321", "british-library:Add MS 12336", "british-library:MSS Jav 25", "british-library:MSS Jav 31", "british-library:MSS Jav 61", "british-library:MSS Malay A 3"]
  AND (n.name CONTAINS "Crawfurd" OR n.name CONTAINS "Mackenzie" OR n.name CONTAINS "Raffles"
       OR n.name IN ["Sumanap", "Samanap", "Sumĕnĕp", "Sumenep", "Madura"])
RETURN r.name AS record, n.name AS name
ORDER BY record, name
