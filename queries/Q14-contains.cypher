// Q14 - what one manuscript contains, with what the record prints
// question: What texts does a manuscript contain, with their folio ranges?
// param: which=Add MS 12278
MATCH (m:Manuscript {name: $which})-[r:CONTAINS]->(t:Text)
RETURN m.name AS record, t.name AS text, r.item_no AS item_no,
       r.script_variant AS script_variant, r.quality_level AS quality_level
LIMIT 50
