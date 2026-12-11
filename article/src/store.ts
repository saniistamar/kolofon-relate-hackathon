/* The numbering, in one place.

   A chapter is numbered by its place in the list. An evidence is numbered
   by its place in document order, across every chapter: the tabs of the
   first chapter are E1, E2, … and the next chapter continues. Nothing is
   typed, so a chapter inserted anywhere renumbers what follows and no
   number can go stale. */

import { Children, Fragment, isValidElement, type ReactElement, type ReactNode } from "react"
import { Evidence } from "./Evidence"
import type { Chapter, EvidenceProps } from "./types"

export interface EvidenceEntry {
  /** What a <Ref> names. Null when nobody refers to this tab. */
  readonly id: string | null
  readonly label: string
  /** The E number: global, in document order, from one. */
  readonly number: number
  /** The chapter's number, from one. */
  readonly chapter: number
  /** The questions the evidence's graph view shows; empty when it has none. */
  readonly graph: readonly string[]
  readonly body: ReactNode
}

export interface ChapterEntry {
  readonly number: number
  readonly title: string
  readonly kicker: string
  readonly prose: ReactNode
  readonly evidence: readonly EvidenceEntry[]
}

/** The tabs of a chapter: the Evidence elements, through any fragment. */
function tabsOf(node: ReactNode, out: Array<ReactElement<EvidenceProps>>): void {
  Children.forEach(node, (child) => {
    if (!isValidElement(child)) return
    if (child.type === Evidence) {
      out.push(child as ReactElement<EvidenceProps>)
      return
    }
    if (child.type === Fragment) tabsOf((child.props as { children?: ReactNode }).children, out)
  })
}

/** Read the chapter list into its numbered form. */
export function read(chapters: readonly Chapter[]): readonly ChapterEntry[] {
  let number = 0
  return chapters.map((chapter, index) => {
    const tabs: Array<ReactElement<EvidenceProps>> = []
    tabsOf(chapter.evidence, tabs)
    const evidence: EvidenceEntry[] = tabs.map((tab) => {
      number += 1
      const graph = tab.props.graph
      return {
        id: tab.props.id ?? null,
        label: tab.props.label,
        number,
        chapter: index + 1,
        graph: typeof graph === "string" ? [graph] : graph ?? [],
        body: tab.props.children,
      }
    })
    return {
      number: index + 1,
      title: chapter.title,
      kicker: chapter.kicker,
      prose: chapter.prose,
      evidence,
    }
  })
}

/** Every evidence that carries an id, by that id. */
export function byId(entries: readonly ChapterEntry[]): ReadonlyMap<string, EvidenceEntry> {
  const index = new Map<string, EvidenceEntry>()
  for (const chapter of entries) for (const evidence of chapter.evidence) {
    if (evidence.id === null) continue
    index.set(evidence.id, evidence)
  }
  return index
}

/** The address of a chapter: its title as a slug, with its number in front. */
export function addressOf(entry: ChapterEntry): string {
  const slug = entry.title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
  return `ch-${String(entry.number).padStart(2, "0")}-${slug}`
}

/** The chapter an evidence sits in. */
export function chapterOf(entries: readonly ChapterEntry[], evidence: EvidenceEntry): ChapterEntry | undefined {
  return entries.find((entry) => entry.number === evidence.chapter)
}
