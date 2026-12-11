/**
 * The notation of an identifier, declared per dataset (checkpoint 04,
 * 5.6; item 48). The notation is a fact about how one dataset writes
 * its own identifiers, of the same sort as the divider of a list, and
 * the build checks the declaration against the identifiers
 * themselves. The heuristic that reads it names no value of the
 * store: the declaration is the register's, and the check refuses to
 * run the heuristic when the identifiers do not carry it.
 *
 * The declaration for the British Library: the collection words are
 * the first words of the identifiers; the prose may leave out the
 * abbreviation MS where it is not the first word; the ASCII full stop
 * and the width of spaces carry no letters. MSS is a collection word
 * in this dataset ("MSS Jav 25"), so it never drops. The check
 * verifies that every declared abbreviation sits as a mid token of
 * some identifier and that the notation keeps the identifiers
 * distinct.
 */
import { foldKey } from "./graph.ts"

export interface Notation {
  readonly dataset: string
  /** the first words of the identifiers */
  readonly collectionWords: ReadonlyArray<string>
  /** the letter tokens the prose may drop, where they are not the
   *  first word */
  readonly abbreviations: ReadonlyArray<string>
}

export interface NotationCheck {
  readonly notation: Notation
  /** what the check refused, if anything; an empty list admits the notation */
  readonly failures: Array<string>
}

/** The declared abbreviations, per dataset: what the register says
 *  the prose may leave out of an identifier. The heuristic lint reads
 *  this declaration: a literal the register declares is the
 *  notation's, not a value the heuristic happens to know. */
export const DECLARED: Readonly<Record<string, ReadonlyArray<string>>> = {
  "british-library": ["MS"]
}

/** The notation key: the fold key's tokens — runs between whitespace,
 *  so a mark like the asterisk of "Add MS 12385*" stays — with a
 *  declared abbreviation dropped where it is not the first token. */
export const notationKey = (
  s: string,
  abbreviations: ReadonlySet<string>
): string => {
  const tokens = foldKey(s).split(/\s+/).filter(Boolean)
  const out: Array<string> = []
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!
    if (i > 0 && abbreviations.has(t)) continue
    out.push(t)
  }
  return out.join(" ")
}

/** Declare and check the notation of one dataset from its
 *  identifiers. */
export const declareNotation = (
  dataset: string,
  identifiers: ReadonlyArray<string>
): NotationCheck => {
  const failures: Array<string> = []
  const collectionWords = new Set<string>()
  for (const id of identifiers) {
    const first = id.trim().split(/\s+/)[0]
    if (first !== undefined && first !== "") {
      collectionWords.add(first.replace(/\./g, ""))
    }
  }
  const abbreviations = new Set((DECLARED[dataset] ?? []).map((a) => a.toLowerCase()))

  // the check: each declared abbreviation sits as a mid token (after
  // the first word, never the last) of some identifier, and the
  // notation keeps every identifier distinct
  for (const a of abbreviations) {
    const occurs = identifiers.some((id) => {
      const tokens = id.trim().split(/\s+/)
      return tokens.slice(1, -1).some((t) => t.toLowerCase() === a.toLowerCase())
    })
    if (!occurs) failures.push(`${dataset}: the declared abbreviation ${a} is a mid token of no identifier`)
  }
  const canon = (id: string): string =>
    notationKey(foldKey(id), abbreviations)
  const byKey = new Map<string, string>()
  for (const id of identifiers) {
    const key = canon(id)
    const held = byKey.get(key)
    if (held !== undefined) {
      failures.push(`${dataset}: the notation joins ${held} and ${id}`)
    }
    byKey.set(key, id)
  }

  return {
    notation: {
      dataset,
      collectionWords: Array.from(collectionWords).sort(),
      abbreviations: Array.from(abbreviations).sort()
    },
    failures
  }
}
