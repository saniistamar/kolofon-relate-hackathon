import { describe, expect, it } from "vitest"
import { Evidence } from "./Evidence"
import { addressOf, byId, read } from "./store"
import type { Chapter } from "./types"

const chapter = (title: string, evidence: React.ReactNode): Chapter => ({
  title,
  kicker: "Buleleng · 1814",
  prose: <p>words</p>,
  evidence,
})

describe("the numbering", () => {
  it("numbers the chapters and the tabs in document order", () => {
    const chapters = [
      chapter("The gift", (
        <>
          <Evidence id="sentences" label="the two sentences">one</Evidence>
          <Evidence label="the engraving">two</Evidence>
        </>
      )),
      chapter("The giver", (
        <>
          <Evidence id="kingdom" label="three spellings">three</Evidence>
        </>
      )),
    ]
    const entries = read(chapters)
    expect(entries.map((c) => [c.number, c.title, c.evidence.map((e) => e.number)])).toEqual([
      [1, "The gift", [1, 2]],
      [2, "The giver", [3]],
    ])
  })

  it("gives an id to the evidence that carries one, and null to the tab that does not", () => {
    const entries = read([chapter("One", (
      <>
        <Evidence id="a" label="A" />
        <Evidence label="B" />
      </>
    ))])
    expect(entries[0]?.evidence.map((e) => e.id)).toEqual(["a", null])
    expect([...byId(entries).keys()]).toEqual(["a"])
  })

  it("ignores an Evidence that sits in the words: it is not a tab", () => {
    const chapters: Chapter[] = [{
      title: "One",
      kicker: "k",
      prose: <p><Evidence label="lost" /></p>,
      evidence: <Evidence label="tab" />,
    }]
    const entries = read(chapters)
    expect(entries[0]?.evidence.map((e) => e.label)).toEqual(["tab"])
  })

  it("carries a graph view's questions, one id as one, and none where it names none", () => {
    const entries = read([chapter("One", (
      <>
        <Evidence label="one" graph="held" />
        <Evidence label="several" graph={["held", "empty"]} />
        <Evidence label="none" />
      </>
    ))])
    expect(entries[0]?.evidence.map((e) => e.graph)).toEqual([["held"], ["held", "empty"], []])
  })
})

describe("the address of a chapter", () => {
  it("is the number and the title as a slug", () => {
    const entries = read([chapter("The name of a place", <Evidence label="x" />)])
    expect(addressOf(entries[0]!)).toBe("ch-01-the-name-of-a-place")
  })
})
