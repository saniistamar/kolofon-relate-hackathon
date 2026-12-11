import { describe, expect, it } from "vitest"
import { Evidence } from "./Evidence"
import { Note } from "./parts/Note"
import { Quote } from "./parts/Quote"
import { Ref } from "./parts/Ref"
import { review } from "./rules"
import type { ArticleData, Chapter } from "./types"

const data = (): ArticleData => ({
  digest: "d",
  attribution: [],
  plate: null,
  queries: {
    held: { question: "Held?", statement: "MATCH (n) RETURN n", columns: ["n"], rows: [{ n: "one" }] },
    empty: { question: "Empty?", statement: "MATCH (n) RETURN n", columns: ["n"], rows: [], empty: "the store holds none" },
  },
  records: { "Add MS 12277": { title: "Kutāra Mānawa", scope_and_content: "Presented to J. Crawfurd, 1814." } },
  shelf: [],
  silent: { total: 0, withHistory: 0 },
  counts: { records: 0 },
  labels: {},
  leftout: [],
})

const chapter = (over: Partial<Chapter>): Chapter => ({
  title: "The gift",
  kicker: "Buleleng · 1814",
  prose: <p>The record says so.</p>,
  evidence: <Evidence label="the record" />,
  ...over,
})

/* A stand-in for any part that names what it reads: the rules read the
   props by name, whatever the component is. */
function Part(_props: { readonly query?: string; readonly record?: string }) {
  return null
}

const problems = (chapters: Chapter[], baked = data()): string[] =>
  review(chapters, baked).findings.map((f) => f.problem)

describe("the rules of the content", () => {
  it("passes on a chapter that holds", () => {
    expect(problems([chapter({})])).toEqual([])
  })

  it("refuses one id on two tabs", () => {
    const prose = <p><Ref to="same">words</Ref></p>
    const evidence = (
      <>
        <Evidence id="same" label="one" />
        <Evidence id="same" label="two" />
      </>
    )
    expect(problems([chapter({ prose, evidence })])).toContain(
      "the id \"same\" is already E1 in chapter 1; one id, one tab",
    )
  })

  it("refuses a reference to an evidence that is not there", () => {
    const prose = <p><Ref to="missing">words</Ref></p>
    expect(problems([chapter({ prose })])).toContain("a <Ref to=\"missing\"> names no evidence")
  })

  it("refuses a tab that sits in the words", () => {
    const prose = <p><Evidence label="lost" /></p>
    expect(problems([chapter({ prose })])).toContain(
      "an <Evidence> sits in the words; it belongs in the chapter's evidence",
    )
  })

  it("refuses a sixth tab, and passes five", () => {
    const five = (
      <>
        <Evidence label="one" /><Evidence label="two" /><Evidence label="three" />
        <Evidence label="four" /><Evidence label="five" />
      </>
    )
    const six = <>{five}<Evidence label="six" /></>
    expect(problems([chapter({ evidence: five })])).toEqual([])
    expect(problems([chapter({ evidence: six })])).toContain("carries 6 tabs; 5 is the cap")
  })

  it("refuses a part that names a question the bake never ran", () => {
    const evidence = (
      <Evidence label="the record">
        <Part query="never" />
      </Evidence>
    )
    expect(problems([chapter({ evidence })])).toContain(
      "names the question \"never\", which the bake did not run",
    )
  })

  it("refuses a graph view that names a question the bake never ran, or names one twice", () => {
    const never = <Evidence label="the record" graph="never" />
    const twice = <Evidence label="the record" graph={["held", "held"]} />
    const held = <Evidence label="the record" graph={["held", "empty"]} />
    expect(problems([chapter({ evidence: never })])).toContain(
      "names the graph question \"never\", which the bake did not run",
    )
    expect(problems([chapter({ evidence: twice })])).toContain(
      "names the graph question \"held\" twice",
    )
    expect(problems([chapter({ evidence: held })])).toEqual([])
  })

  it("refuses a part that names a record the bake does not hold", () => {
    const evidence = (
      <Evidence label="the record">
        <Part record="Add MS 99999" />
      </Evidence>
    )
    expect(problems([chapter({ evidence })])).toContain(
      "names the record \"Add MS 99999\", which the bake does not hold",
    )
  })

  it("holds a quotation to the record, code point for code point", () => {
    const holds = <Evidence label="q"><Quote record="Add MS 12277">Presented to J. Crawfurd, 1814.</Quote></Evidence>
    const clause = <Evidence label="q"><Quote record="Add MS 12277">Presented to J. Crawfurd</Quote></Evidence>
    const misses = <Evidence label="q"><Quote record="Add MS 12277">Presented to John Crawfurd</Quote></Evidence>
    expect(problems([chapter({ evidence: holds })])).toEqual([])
    expect(problems([chapter({ evidence: clause })])).toEqual([])
    expect(problems([chapter({ evidence: misses })])).toContain(
      "quotes “Presented to John Crawfurd”, which does not appear in Add MS 12277, code point for code point",
    )
  })

  it("refuses a count typed into a note, and takes one from an expression", () => {
    const typed = <Evidence label="n"><Note>163 years after the gift.</Note></Evidence>
    const computed = <Evidence label="n"><Note>{163} years after the gift.</Note></Evidence>
    const named = <Evidence label="n"><Note>Add MS 12277 is the law book.</Note></Evidence>
    expect(problems([chapter({ evidence: typed })])).toContain(
      "types the number “163” in a note; a count comes from the bake, as {expression}",
    )
    expect(problems([chapter({ evidence: computed })])).toEqual([])
    expect(problems([chapter({ evidence: named })])).toEqual([])
  })

  it("refuses an empty answer that carries no reason", () => {
    const baked = data()
    const broken: ArticleData = {
      ...baked,
      queries: { ...baked.queries, empty: { question: "Empty?", statement: "MATCH (n) RETURN n", columns: ["n"], rows: [] } },
    }
    expect(problems([chapter({})], broken)).toContain(
      "the answer is empty and carries no reason; write the reason into the question file",
    )
  })

  it("lists a reference that crosses chapters, and does not refuse it", () => {
    const chapters = [
      chapter({ evidence: <Evidence id="here" label="this one" />, prose: <p><Ref to="elsewhere">words</Ref></p> }),
      chapter({ title: "The giver", evidence: <Evidence id="elsewhere" label="there" /> }),
    ]
    const result = review(chapters, data())
    expect(result.findings).toEqual([])
    expect(result.notes.map((n) => n.problem)).toEqual([
      "refers to E2 in chapter 02; the reader is taken there",
    ])
  })
})
