/**
 * The negative tests of the lint that stands beside the laws: the
 * code of a heuristic holds no string of the store outside the
 * notation a dataset declares (kolofon/004 D9). The lint is pure
 * (`heuristicLintFindings`): the check command reads
 * src/domain/resolution/ and the store's Names and feeds them in;
 * here the fixtures stand in for both.
 */
import { describe, expect, it } from "vitest"
import { heuristicLintFindings, stringLiterals } from "./laws.ts"

describe("the literal extractor", () => {
  it("takes quoted strings and the template's static chunks, and drops comments", () => {
    const src = [
      "const a = 'x' // 'in a comment'",
      "/* 'also in a comment' */",
      "const b = `t ${v} u`",
      'const c = "q"'
    ].join("\n")
    expect(stringLiterals(src)).toEqual(["x", "t ", " u", "q"])
  })

  it("unescapes what the literal carries", () => {
    expect(stringLiterals("const a = 'a\\u0041'")).toEqual(["aA"])
  })
})

describe("the heuristic lint", () => {
  const storeNames = new Set(["Samarang", "Add MS 12385", "Jav 58"])
  const declared = new Set(["MS", "fold", "FOLDS_TO", "Name", "heuristic", "basis"])

  it("holds on a heuristic that names only declarations", () => {
    const src = [
      "import { foldKey } from './graph.ts'",
      "export const HEURISTIC = 'fold'",
      "const t = 'FOLDS_TO'",
      "const abbr = 'MS'", // the notation the dataset declares
      "const b = `notation of ${dataset}: dots and whitespace`"
    ].join("\n")
    expect(heuristicLintFindings([{ file: "fold.ts", text: src }], storeNames, declared))
      .toEqual([])
  })

  it("fails when a heuristic carries a Name of the store", () => {
    const src = [
      "export const HEURISTIC = 'fold'",
      "const hub = 'Samarang' // a value we know — the overfitting smell"
    ].join("\n")
    const found = heuristicLintFindings([{ file: "fold.ts", text: src }], storeNames, declared)
    expect(found.length).toBe(1)
    expect(found[0]).toContain("fold.ts")
    expect(found[0]).toContain('"Samarang"')
  })

  it("passes a Name that appears in a comment or a template hole", () => {
    const src = [
      "// Samarang sits in the prose below",
      "/* Add MS 12385 is an identifier */",
      "const s = `reach of ${name}`"
    ].join("\n")
    expect(heuristicLintFindings([{ file: "fold.ts", text: src }], storeNames, declared))
      .toEqual([])
  })

  it("skips module specifiers and one-character literals", () => {
    const src = [
      "import { x } from './graph.ts'",
      "import y from 'node:crypto'",
      "const sep = '\\u0000'"
    ].join("\n")
    expect(heuristicLintFindings([{ file: "fold.ts", text: src }], storeNames, declared))
      .toEqual([])
  })
})
