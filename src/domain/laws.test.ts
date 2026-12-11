/**
 * The negative tests of the twelve laws (kolofon/004 step 1.7): each
 * law gets a fixture that breaks it, and the test expects the law's
 * own finding. A law with no negative test is not done. The laws are
 * pure functions (src/domain/laws.ts): the check command gathers the
 * store's rows and feeds them in; here the fixtures stand in for the
 * store.
 */
import { describe, expect, it } from "vitest"
import type { Json } from "./json.ts"
import type { OntologyDoc, NodeDef, PropDef, RelDef } from "./ontology.ts"
import { modelPage } from "./model-page.ts"
import { Vault } from "./vault.ts"
import type { Row } from "./rows.ts"
import {
  afterLedgerCounts,
  applyVerdictLedger,
  articleFindings,
  countsAgree,
  digestFindings,
  duplicateNameFindings,
  interpretationInputFindings,
  labelCountsStable,
  leadFindings,
  manifestAgreementFindings,
  mentionPlaceFindings,
  modelPageFindings,
  ontologyAgreementFindings,
  reportLeadCounts,
  rowModelFindings,
  secretFindings,
  silentShortfallFindings,
  traceFindings,
  type StoreNode,
  type StoreRel
} from "./laws.ts"

const n = (label: string, name: string, props: Record<string, Json> = {}): StoreNode => ({
  label,
  name,
  props
})

const r = (
  fromLabel: string,
  from: string,
  type: string,
  toLabel: string,
  to: string,
  props: Record<string, Json> = {}
): StoreRel => ({ fromLabel, from, type, toLabel, to, props })

// --- law 1 -------------------------------------------------------------------

const L1_TYPES = new Set(["IDENTIFIED_BY"])
const LEAD_TYPES = new Set(["FOLDS_TO"])

const traced = (): { nodes: Array<StoreNode>; rels: Array<StoreRel> } => ({
  nodes: [
    n("Dataset", "ds"),
    n("Table", "ds:tbl"),
    n("Record", "ds:R1"),
    n("Name", "R1"),
    n("Mention", "ds:R1|custodial_history|0|2", { field: "custodial_history", start: 0, end: 2 })
  ],
  rels: [
    r("Table", "ds:tbl", "TABLE_OF", "Dataset", "ds"),
    r("Record", "ds:R1", "READ_FROM", "Table", "ds:tbl", { row: "R1" }),
    r("Record", "ds:R1", "IDENTIFIED_BY", "Name", "R1", { origin: "native", field: "reference" }),
    r("Record", "ds:R1", "MENTIONS", "Mention", "ds:R1|custodial_history|0|2",
      { origin: "inferred", field: "custodial_history" }),
    r("Mention", "ds:R1|custodial_history|0|2", "HAS_STRING", "Name", "R1",
      { origin: "inferred", field: "custodial_history" }),
    r("Mention", "ds:R1|custodial_history|0|2", "INTERPRETED_AS", "Term", "place",
      { source: "read:custody:R1#0:abc", confidence: 0.9 }),
    r("Name", "r1", "FOLDS_TO", "Name", "R1", { heuristic: "fold", basis: "r1" })
  ]
})

describe("law 1: every statement traces to the dataset", () => {
  it("holds on a store where everything traces", () => {
    const g = traced()
    expect(traceFindings(g.nodes, g.rels, L1_TYPES, LEAD_TYPES)).toEqual([])
  })

  it("fails when a Table reaches no Dataset", () => {
    const g = traced()
    g.rels = g.rels.filter((x) => x.type !== "TABLE_OF")
    expect(traceFindings(g.nodes, g.rels, L1_TYPES, LEAD_TYPES).join("\n"))
      .toContain("a Table reaches no Dataset")
  })

  it("fails when a Record reaches no Table", () => {
    const g = traced()
    g.rels = g.rels.filter((x) => x.type !== "READ_FROM")
    expect(traceFindings(g.nodes, g.rels, L1_TYPES, LEAD_TYPES).join("\n"))
      .toContain("a Record reaches no Table")
  })

  it("fails when a layer-1 relation carries no field", () => {
    const g = traced()
    g.rels = g.rels.map((x) =>
      x.type === "IDENTIFIED_BY" ? { ...x, props: { origin: "native" } } : x
    )
    expect(traceFindings(g.nodes, g.rels, L1_TYPES, LEAD_TYPES).join("\n"))
      .toContain("a layer-1 relation carries no field")
  })

  it("fails when a Mention has no Record, field, start or end", () => {
    const g = traced()
    g.rels = g.rels.filter((x) => x.type !== "MENTIONS")
    expect(traceFindings(g.nodes, g.rels, L1_TYPES, LEAD_TYPES).join("\n"))
      .toContain("a Mention has no Record")
    const g2 = traced()
    g2.nodes = g2.nodes.map((x) =>
      x.label === "Mention" ? { ...x, props: { field: "custodial_history", start: 0 } } : x
    )
    const found = traceFindings(g2.nodes, g2.rels, L1_TYPES, LEAD_TYPES).join("\n")
    expect(found).toContain("a Mention carries no end")
  })

  it("fails when an interpretation names no source or confidence", () => {
    const g = traced()
    g.rels = g.rels.map((x) =>
      x.type === "INTERPRETED_AS" ? { ...x, props: { source: "read:custody:R1#0:abc" } } : x
    )
    expect(traceFindings(g.nodes, g.rels, L1_TYPES, LEAD_TYPES).join("\n"))
      .toContain("an interpretation carries no confidence")
    const g2 = traced()
    g2.rels = g2.rels.map((x) =>
      x.type === "INTERPRETED_AS" ? { ...x, props: { confidence: 0.9 } } : x
    )
    expect(traceFindings(g2.nodes, g2.rels, L1_TYPES, LEAD_TYPES).join("\n"))
      .toContain("an interpretation names no source")
  })

  it("fails when a lead names no heuristic or basis", () => {
    const g = traced()
    g.rels = g.rels.map((x) =>
      x.type === "FOLDS_TO" ? { ...x, props: { heuristic: "fold" } } : x
    )
    expect(traceFindings(g.nodes, g.rels, L1_TYPES, LEAD_TYPES).join("\n"))
      .toContain("a lead carries no basis")
    const g2 = traced()
    g2.rels = g2.rels.map((x) =>
      x.type === "FOLDS_TO" ? { ...x, props: { basis: "r1" } } : x
    )
    expect(traceFindings(g2.nodes, g2.rels, L1_TYPES, LEAD_TYPES).join("\n"))
      .toContain("a lead names no heuristic")
  })
})

// --- law 2 -------------------------------------------------------------------

describe("law 2: a mention's place holds its string", () => {
  const text = "Presented at Batavia in 1820."
  const fieldTextOf = (record: string, field: string): string | undefined =>
    record === "british-library:R1" && field === "custodial_history" ? text : undefined

  it("holds when the slice is the string", () => {
    expect(mentionPlaceFindings([
      { record: "british-library:R1", field: "custodial_history", start: 13, end: 20, string: "Batavia" }
    ], fieldTextOf)).toEqual([])
  })

  it("fails when the slice is not the string", () => {
    const found = mentionPlaceFindings([
      { record: "british-library:R1", field: "custodial_history", start: 13, end: 20, string: "Bataviax" }
    ], fieldTextOf)
    expect(found.join("\n")).toContain("the field holds")
  })

  it("fails when no field text stands behind the mention", () => {
    const found = mentionPlaceFindings([
      { record: "dreamsea:M1", field: "copyist", start: 0, end: 3, string: "Rai" }
    ], fieldTextOf)
    expect(found.join("\n")).toContain("no field text")
  })

  it("fails when the place is outside the field", () => {
    const found = mentionPlaceFindings([
      { record: "british-library:R1", field: "custodial_history", start: 20, end: 40, string: "1820." }
    ], fieldTextOf)
    expect(found.join("\n")).toContain("outside the field")
  })
})

// --- law 3 -------------------------------------------------------------------

describe("law 3: an interpretation never leaves its input", () => {
  const recordFieldOf = (cls: string): string | undefined =>
    cls === "custody" ? "custodial_history" : undefined
  const datasetOfClass = (cls: string): string | undefined =>
    cls === "custody" ? "british-library" : cls === "colophon" ? "dreamsea" : undefined
  const patterns = {
    year: { dataset: "british-library", fields: ["custodial_history"] },
    monk: { dataset: "dreamsea", fields: ["copyist"] }
  }

  it("holds when the read's mention sits on the read's record and field", () => {
    expect(interpretationInputFindings([
      { record: "british-library:R1", field: "custodial_history", source: "read:custody:R1#3:abc" }
    ], recordFieldOf, datasetOfClass, patterns)).toEqual([])
  })

  it("holds when the colophon read's mention sits on its dataset's record", () => {
    expect(interpretationInputFindings([
      { record: "dreamsea:DS1", field: "colophon", source: "read:colophon:DS1#0:abc" }
    ], (cls) => (cls === "colophon" ? "colophon" : undefined), datasetOfClass, patterns))
      .toEqual([])
  })

  it("fails when the read names a class no schema holds", () => {
    const found = interpretationInputFindings([
      { record: "dreamsea:DS1", field: "colophon", source: "read:memory:DS1#0:abc" }
    ], recordFieldOf, datasetOfClass, patterns)
    expect(found.join("\n")).toContain("no schema holds it")
  })

  it("fails when the mention sits on another record", () => {
    const found = interpretationInputFindings([
      { record: "british-library:R2", field: "custodial_history", source: "read:custody:R1#3:abc" }
    ], recordFieldOf, datasetOfClass, patterns)
    expect(found.join("\n")).toContain("the mention sits on")
  })

  it("fails when the mention sits in another field", () => {
    const found = interpretationInputFindings([
      { record: "british-library:R1", field: "scope_and_content", source: "read:custody:R1#3:abc" }
    ], recordFieldOf, datasetOfClass, patterns)
    expect(found.join("\n")).toContain("the mention sits in")
  })

  it("holds when the pattern's mention sits in the pattern's input", () => {
    expect(interpretationInputFindings([
      { record: "dreamsea:M1", field: "copyist", source: "pattern:monk@1" }
    ], recordFieldOf, datasetOfClass, patterns)).toEqual([])
  })

  it("fails when a pattern's mention leaves the pattern's input", () => {
    const found = interpretationInputFindings([
      { record: "british-library:R1", field: "copyist", source: "pattern:monk@1" }
    ], recordFieldOf, datasetOfClass, patterns)
    expect(found.join("\n")).toContain("the pattern reads dreamsea")
  })

  it("fails on a source that is neither a read nor a declared pattern", () => {
    const found = interpretationInputFindings([
      { record: "british-library:R1", field: "custodial_history", source: "memory:mine" }
    ], recordFieldOf, datasetOfClass, patterns)
    expect(found.join("\n")).toContain("neither a read nor a declared pattern")
  })
})

// --- law 4 -------------------------------------------------------------------

describe("law 4: no two Names share one string", () => {
  it("holds when no two Names share one string", () => {
    expect(duplicateNameFindings(["alpha", "beta"])).toEqual([])
  })

  it("fails when two Names share one string", () => {
    const found = duplicateNameFindings(["alpha", "beta", "alpha"])
    expect(found[0]).toContain("1 strings hold more than one Name node")
    expect(found.join("\n")).toContain('"alpha" is 2 Name nodes')
  })
})

// --- law 5 -------------------------------------------------------------------

const nodeRow = (label: string, name: string): Row => ({
  origin: "native",
  dataset: "d",
  src_label: label,
  src_name: name,
  relation: null,
  tgt_label: null,
  tgt_name: null,
  props: {}
})

const edgeRow = (
  srcLabel: string,
  srcName: string,
  relation: string,
  tgtLabel: string,
  tgtName: string
): Row => ({
  origin: "resolved",
  dataset: "d",
  src_label: srcLabel,
  src_name: srcName,
  relation,
  tgt_label: tgtLabel,
  tgt_name: tgtName,
  props: {}
})

const countsOf = (v: Vault): Record<string, number> => {
  const out: Record<string, number> = {}
  for (const [label, names] of v.nodes) out[label] = names.size
  return out
}

describe("law 5: nothing merges", () => {
  it("holds when the resolution layer adds relations only", () => {
    const before = new Vault()
    before.add(nodeRow("Name", "alpha"))
    before.add(nodeRow("Name", "beta"))
    const after = new Vault()
    after.add(nodeRow("Name", "alpha"))
    after.add(nodeRow("Name", "beta"))
    after.add(edgeRow("Name", "alpha", "FOLDS_TO", "Name", "beta"))
    expect(labelCountsStable(countsOf(before), countsOf(after))).toEqual([])
  })

  it("fails when a resolution row brings a node", () => {
    const before = new Vault()
    before.add(nodeRow("Name", "alpha"))
    before.add(nodeRow("Name", "beta"))
    const after = new Vault()
    after.add(nodeRow("Name", "alpha"))
    after.add(nodeRow("Name", "beta"))
    after.add(nodeRow("Name", "alpha/beta")) // a merge by the back door
    expect(labelCountsStable(countsOf(before), countsOf(after)))
      .toEqual(["Name: 2 before the resolution layer, 3 after"])
  })

  it("caps its lines at ten with the true remainder", () => {
    const before: Record<string, number> = {}
    const after: Record<string, number> = {}
    for (let i = 0; i < 12; i++) {
      before[`L${i}`] = 1
      after[`L${i}`] = 2
    }
    const found = labelCountsStable(before, after)
    expect(found).toHaveLength(11)
    expect(found[10]).toBe("...and 2 more")
  })
})

// --- law 6 -------------------------------------------------------------------

describe("law 6: every lead is declared and grounded", () => {
  const types = new Set(["FOLDS_TO"])
  const heuristics = new Set(["fold"])

  it("holds on a declared, grounded lead", () => {
    expect(leadFindings([{ type: "FOLDS_TO", heuristic: "fold", basis: "r1" }], types, heuristics))
      .toEqual([])
  })

  it("fails on an undeclared type or heuristic", () => {
    const found = leadFindings([{ type: "SAME_AS", heuristic: "fold", basis: "x" }], types, heuristics)
    expect(found.join("\n")).toContain("the lead type SAME_AS is not declared")
    const found2 = leadFindings([{ type: "FOLDS_TO", heuristic: "vibes", basis: "x" }], types, heuristics)
    expect(found2.join("\n")).toContain("is not declared")
  })

  it("fails on an empty basis", () => {
    const found = leadFindings([{ type: "FOLDS_TO", heuristic: "fold", basis: "" }], types, heuristics)
    expect(found.join("\n")).toContain("carries no basis")
  })
})

// --- law 7 -------------------------------------------------------------------

const prop = (over: Partial<PropDef> = {}): PropDef => ({
  type: "STRING",
  key: false,
  mustExist: false,
  oneOf: undefined,
  ...over
})

const nodeDef = (id: string, label: string, props: Record<string, PropDef> = {}): NodeDef => ({
  id,
  label,
  description: "",
  properties: props
})

const relDef = (
  id: string,
  type: string,
  from: string,
  to: string,
  props: Record<string, PropDef> = {}
): RelDef => ({ id, type, from, to, description: "", properties: props })

const model = (extra: Record<string, PropDef> = {}): OntologyDoc => ({
  id: "t",
  name: "T",
  nodes: { rec: nodeDef("rec", "Record", { name: prop({ key: true, mustExist: true }), ...extra }) },
  relationships: { reads: relDef("reads", "READS", "rec", "rec", { origin: prop() }) }
})

describe("law 7: the store agrees with the declared model", () => {
  it("holds when the store holds the declared document", () => {
    expect(ontologyAgreementFindings(model(), model())).toEqual([])
  })

  it("fails when the store's document differs", () => {
    const held = model({ extra: prop() })
    expect(ontologyAgreementFindings(model(), held).length).toBeGreaterThan(0)
    expect(ontologyAgreementFindings(model(), undefined).join("\n"))
      .toContain("the store holds no ontology document")
  })

  it("fails when a row uses a property the model does not declare", () => {
    const found = rowModelFindings(model(), [n("Record", "ds:R1", { name: "x", bogus: "y" })], [])
    expect(found.join("\n")).toContain("Record.bogus: property not declared")
    expect(rowModelFindings(model(), [n("Record", "ds:R1", { name: "x" })], [])).toEqual([])
  })

  it("fails when a relation row runs against the declared endpoints", () => {
    const found = rowModelFindings(model(), [], [r("Table", "t", "READS", "Dataset", "d")])
    expect(found.join("\n")).toContain("Record->Record")
  })

  it("holds when the generated page is the model, fails when it is not", () => {
    const counts = { Record: 3 }
    expect(modelPageFindings(model(), counts, modelPage(model(), counts))).toEqual([])
    expect(modelPageFindings(model(), counts, "not the page").join("\n")).toContain("differs")
    expect(modelPageFindings(model(), counts, undefined).join("\n")).toContain("missing")
  })
})

// --- law 8 -------------------------------------------------------------------

describe("law 8: the store gives back what the projection wrote", () => {
  it("holds when the counts agree", () => {
    expect(countsAgree("label", { Record: 3, Name: 5 }, { Name: 5, Record: 3 })).toEqual([])
  })

  it("fails on a count that disagrees, either way", () => {
    expect(countsAgree("label", { Record: 4 }, { Record: 3 }).join("\n")).toContain("the record says 3")
    expect(countsAgree("label", {}, { Record: 3 }).join("\n")).toContain("the store holds none")
    expect(countsAgree("label", { Record: 3 }, {}).join("\n")).toContain("the record holds none")
    expect(countsAgree("label", { Record: 3 }, undefined).join("\n"))
      .toContain("no label counts are recorded")
  })

  it("holds when the record says 0 and the store groups no key", () => {
    // a heuristic that wrote nothing: no rows, so no group in the store
    expect(countsAgree("heuristic", {}, { kb_label: 0 })).toEqual([])
    expect(countsAgree("heuristic", {}, { kb_label: 1 }).join("\n"))
      .toContain("the store holds none, the record says 1")
  })
})

// --- law 9 -------------------------------------------------------------------

describe("law 9: the store equals its recorded digest", () => {
  it("holds when the recorded digest is the store's", () => {
    expect(digestFindings("abc", "abc")).toEqual([])
  })

  it("fails when the digest differs or is missing", () => {
    expect(digestFindings("abc", "def").join("\n")).toContain("the build recorded abc")
    expect(digestFindings(undefined, "def").join("\n")).toContain("records no digest")
  })
})

// --- law 10 ------------------------------------------------------------------

describe("law 10: every question of the article is a question its bake ran", () => {
  it("holds when the files and the bake cover one another", () => {
    expect(articleFindings(["gift", "shelf"], [
      { id: "gift", rows: 8 },
      { id: "shelf", rows: 0, reason: "the store holds none" }
    ])).toEqual([])
  })

  it("fails on a question with no answer, an answer with no file, and an empty answer with no reason", () => {
    const found = articleFindings(["gift", "shelf"], [
      { id: "shelf", rows: 0 },
      { id: "year", rows: 17 }
    ]).join("\n")
    expect(found).toContain("gift.cypher asks gift, and the bake holds no answer")
    expect(found).toContain("the bake answers year, and no question file asks it")
    expect(found).toContain("shelf: 0 rows and no reason")
  })
})

// --- law 11 ------------------------------------------------------------------

describe("law 11: no result is silently short", () => {
  it("holds when the digest hashed every row and empty answers carry reasons", () => {
    expect(silentShortfallFindings(4, 3, 1, [
      { query: "N05.json", status: "empty", rowCount: 0, reason: "one refusal, by name" }
    ])).toEqual([])
  })

  it("fails when the digest hashed short, or an empty answer carries no reason", () => {
    expect(silentShortfallFindings(5, 3, 1, []).join("\n")).toContain("the digest hashed 5")
    expect(silentShortfallFindings(4, 3, 1, [
      { query: "N05.json", status: "empty", rowCount: 0 }
    ]).join("\n")).toContain("0 rows and no reason")
    expect(silentShortfallFindings(4, undefined, 1, []).join("\n"))
      .toContain("the store's counts did not come back")
  })
})

// --- law 12 ------------------------------------------------------------------

describe("law 12: nothing secret, and the manifest agrees", () => {
  it("holds on clean files and a true manifest", () => {
    expect(secretFindings([{ name: "a.md", text: "# nothing here\n" }])).toEqual([])
    expect(manifestAgreementFindings(
      [{ dataset: "d", table: "t", file: "t.csv", sha256: "AAA", rows: 5 }],
      [{ file: "t.csv", sha256: "AAA", rows: 5 }],
      ["t.csv"]
    )).toEqual([])
  })

  it("fails on a key-shaped string", () => {
    // assembled from parts so this test file never carries the shape itself
    const fake = ["token ", "sk-or-", "v1-", "abcdefghijklmnopqrst"].join("")
    const found = secretFindings([{ name: "a.md", text: fake }])
    expect(found.join("\n")).toContain("a key-shaped string")
    const fakeAssign = ["OPENROUTER_API", "_KEY = '", "0123456789abcdef", "'"].join("")
    expect(secretFindings([{ name: "b.md", text: fakeAssign }]).join("\n"))
      .toContain("an assigned key")
  })

  it("fails when the manifest disagrees", () => {
    const declared = [{ dataset: "d", table: "t", file: "t.csv", sha256: "AAA", rows: 5 }]
    expect(manifestAgreementFindings(
      declared, [{ file: "t.csv", sha256: "BBB", rows: 5 }], ["t.csv"]
    ).join("\n")).toContain("sha256 differs")
    expect(manifestAgreementFindings(
      declared, [{ file: "t.csv", sha256: "AAA", rows: 4 }], ["t.csv"]
    ).join("\n")).toContain("the file holds 4")
    expect(manifestAgreementFindings(
      declared, [], ["t.csv"]
    ).join("\n")).toContain("declared and missing")
    expect(manifestAgreementFindings(
      declared, [{ file: "t.csv", sha256: "AAA", rows: 5 }], ["t.csv", "u.csv"]
    ).join("\n")).toContain("does not declare it")
  })
})

// --- the ledger, as the build applies it --------------------------------------

describe("the verdict ledger, as the build applies it", () => {
  const leadRow = (src: string, tgt: string, heuristic: string): Row => ({
    origin: "resolved",
    dataset: "d",
    src_label: "Name",
    src_name: src,
    relation: "FOLDS_TO",
    tgt_label: "Name",
    tgt_name: tgt,
    props: { heuristic, basis: `${src}->${tgt}` }
  })

  it("keeps the layer's rows and counts the rejects per heuristic", () => {
    const rows = [leadRow("a", "b", "fold"), leadRow("c", "d", "fold"), leadRow("e", "f", "gloss")]
    const verdictOf = new Map([["a -> b\u0000fold", "reject"]])
    const r = applyVerdictLedger(rows, verdictOf)
    expect(r.kept).toHaveLength(2)
    expect(r.accepted).toEqual([])
    expect(r.suppressed).toEqual(["a -> b (fold)"])
    expect(r.rejectedByHeuristic).toEqual({ fold: 1 })
  })

  it("marks an accepted pair decided and keeps its row", () => {
    const rows = [leadRow("a", "b", "near_name")]
    const r = applyVerdictLedger(rows, new Map([["a -> b\u0000near_name", "accept"]]))
    expect(r.kept).toHaveLength(1)
    expect(r.accepted).toEqual(["a -> b (near_name)"])
    expect(r.rejectedByHeuristic).toEqual({})
  })

  it("keeps both numbers apart: written minus rejected", () => {
    expect(afterLedgerCounts({ fold: 3, gloss: 2 }, { fold: 1 }))
      .toEqual({ fold: 2, gloss: 2 })
    expect(afterLedgerCounts({ fold: 3 }, {})).toEqual({ fold: 3 })
  })
})

describe("the report's lead counts, as law 8 compares them", () => {
  it("prefers what stands after the ledger, and falls back to the layer's own", () => {
    const report = {
      heuristics: {
        fold: { leads: 667, leads_after_ledger: 666 },
        gloss: { leads: 12 }
      }
    }
    expect(reportLeadCounts(report)).toEqual({ fold: 666, gloss: 12 })
    expect(reportLeadCounts(undefined)).toBeUndefined()
    expect(reportLeadCounts({ nope: true })).toBeUndefined()
  })
})
