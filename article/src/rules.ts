/* The rules of the content, as pure functions.

   The page is built from hand-edited files, so the build refuses a file
   that cannot be true: a reference to an evidence that does not exist, a
   tab nobody numbered, a part that names a question the bake never ran, a
   quotation the record does not hold, a count typed by hand. Each rule is
   a function of the chapter list and the baked data, so a test can prove
   it fails on a defect. */

import { Children, isValidElement, type ReactElement, type ReactNode } from "react"
import { Evidence } from "./Evidence"
import { Note } from "./parts/Note"
import { Quote } from "./parts/Quote"
import { Quoted } from "./parts/Quoted"
import { Ref } from "./parts/Ref"
import { read, type EvidenceEntry } from "./store"
import type { ArticleData, Chapter, RefProps } from "./types"

/** The most tabs a chapter carries. Five sit in two rows, and a reader
    can hold five doors in mind; a sixth is a chapter asking to be two. */
export const TABS_AT_MOST = 5

export interface Finding {
  /** Where the defect sits, as a hand editor finds it. */
  readonly where: string
  readonly problem: string
}

export interface Review {
  /** The build refuses these. */
  readonly findings: readonly Finding[]
  /** The build prints these and goes on. */
  readonly notes: readonly Finding[]
}

interface ChildProps {
  readonly children?: ReactNode
  readonly [key: string]: unknown
}

function propsOf(node: ReactElement): ChildProps {
  return node.props as ChildProps
}

/** Every element under a node, itself included, depth first. */
function walk(node: ReactNode, visit: (node: ReactElement) => void): void {
  Children.forEach(node, (child) => {
    if (!isValidElement(child)) return
    visit(child)
    walk(propsOf(child).children, visit)
  })
}

/** The text a node renders, as far as a static walk can tell. */
function textOf(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === "boolean") return ""
  if (typeof node === "string" || typeof node === "number") return String(node)
  if (Array.isArray(node)) return node.map(textOf).join("")
  if (isValidElement(node)) return textOf(propsOf(node).children)
  return ""
}

/** The text a hand typed as a string child: an expression is not typed. */
function typedText(node: ReactNode): string {
  return Children.toArray(node)
    .filter((child): child is string => typeof child === "string")
    .join(" ")
}

function place(chapter: number, title: string, evidence?: EvidenceEntry): string {
  const head = `chapter ${String(chapter).padStart(2, "0")} · ${title}`
  return evidence === undefined ? head : `${head} · E${evidence.number} “${evidence.label}”`
}

export function review(chapters: readonly Chapter[], data: ArticleData): Review {
  const findings: Finding[] = []
  const notes: Finding[] = []
  const entries = read(chapters)

  /* The ids: one evidence, one id. An id names exactly one tab. */
  const seen = new Map<string, EvidenceEntry>()
  for (const chapter of entries) {
    for (const evidence of chapter.evidence) {
      const where = place(chapter.number, chapter.title, evidence)
      /* The graph view names the questions it draws; each one is the bake's. */
      const graphs = new Set<string>()
      for (const query of evidence.graph) {
        if (query.length === 0) {
          findings.push({ where, problem: "names an empty graph question" })
          continue
        }
        if (graphs.has(query)) findings.push({ where, problem: `names the graph question "${query}" twice` })
        graphs.add(query)
        if (data.queries[query] === undefined) {
          findings.push({ where, problem: `names the graph question "${query}", which the bake did not run` })
        }
      }
      if (evidence.id === null || evidence.id.length === 0) continue
      const first = seen.get(evidence.id)
      if (first !== undefined) {
        findings.push({
          where,
          problem: `the id "${evidence.id}" is already E${first.number} in chapter ${first.chapter}; one id, one tab`,
        })
        continue
      }
      seen.set(evidence.id, evidence)
    }
  }

  /* Every tab is numbered; an Evidence in the words is not. */
  for (const chapter of entries) {
    const where = place(chapter.number, chapter.title)
    walk(chapter.prose, (node) => {
      if (node.type === Evidence) {
        findings.push({ where, problem: "an <Evidence> sits in the words; it belongs in the chapter's evidence" })
      }
    })
    if (chapter.evidence.length > TABS_AT_MOST) {
      findings.push({
        where,
        problem: `carries ${chapter.evidence.length} tabs; ${TABS_AT_MOST} is the cap`,
      })
    }
  }

  /* The references: every one names a tab, and a crossing one is listed. */
  for (const chapter of entries) {
    walk(chapter.prose, (node) => {
      if (node.type !== Ref) return
      const to = (node.props as RefProps).to
      const target = seen.get(to)
      const where = place(chapter.number, chapter.title)
      if (target === undefined) {
        findings.push({ where, problem: `a <Ref to="${to}"> names no evidence` })
        return
      }
      if (target.chapter !== chapter.number) {
        notes.push({
          where,
          problem: `refers to E${target.number} in chapter ${String(target.chapter).padStart(2, "0")}; the reader is taken there`,
        })
      }
    })
  }

  /* The baked answers: an empty answer carries its reason. */
  for (const [id, question] of Object.entries(data.queries)) {
    if (question.rows.length === 0 && question.empty === undefined) {
      findings.push({
        where: `question "${id}"`,
        problem: "the answer is empty and carries no reason; write the reason into the question file",
      })
    }
  }

  /* The bodies: a part names only what the bake returned, and a count is
     never typed. A digit the records themselves carry — a shelfmark, a
     year, a page — is a name, and it passes. */
  const carried = new Set<string>()
  for (const [reference, fields] of Object.entries(data.records)) {
    for (const match of `${reference} ${Object.values(fields).join(" ")}`.matchAll(/\d+/g)) {
      carried.add(match[0])
    }
  }

  for (const chapter of entries) {
    for (const evidence of chapter.evidence) {
      const where = place(chapter.number, chapter.title, evidence)
      walk(evidence.body, (node) => {
        const props = propsOf(node)
        const query = props["query"]
        if (typeof query === "string" && data.queries[query] === undefined) {
          findings.push({ where, problem: `names the question "${query}", which the bake did not run` })
        }
        const record = props["record"]
        const known = typeof record === "string" ? data.records[record] : undefined
        if (typeof record === "string" && known === undefined) {
          findings.push({ where, problem: `names the record "${record}", which the bake does not hold` })
        }
        const field = props["name"]
        if (typeof field === "string" && known !== undefined && known[field] === undefined) {
          findings.push({ where, problem: `names the field "${field}", which ${record ?? "the record"} does not carry` })
        }
        if ((node.type === Quote || node.type === Quoted) && typeof record === "string") {
          const quoted = textOf(props.children).trim()
          if (known !== undefined && quoted.length > 0) {
            /* A quotation may stop where a clause stops; what it may not do
               is carry a word the record does not carry. Every code point of
               it must appear in the record, in that order. */
            const holds = Object.values(known).some((field) => field.includes(quoted))
            if (!holds) {
              findings.push({
                where,
                problem: `quotes “${quoted}”, which does not appear in ${record}, code point for code point`,
              })
            }
          }
        }
        if (node.type === Note) {
          const typed = typedText(props.children)
          for (const match of typed.matchAll(/\d{2,}/g)) {
            const digits = match[0]
            if (carried.has(digits)) continue
            findings.push({
              where,
              problem: `types the number “${digits}” in a note; a count comes from the bake, as {expression}`,
            })
          }
        }
      })
    }
  }

  return { findings, notes }
}
