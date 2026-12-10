// Q14 - what one manuscript contains, with what the record prints
// question: What texts does a manuscript contain, with their folio ranges?
// param: which=Add MS 12278
MATCH (m:Manuscript {name: $which})-[r:CONTAINS]->(t:Text)
RETURN m.name AS record, t.name AS text, r.itemNo AS item_no,
       r.scriptVariant AS script_variant, r.qualityLevel AS quality_level
LIMIT 50
