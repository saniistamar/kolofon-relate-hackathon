import type { ReactNode } from "react"

export interface CiteProps {
  readonly href: string
  /** "W" for Wikipedia, "C" for Commons: the mark the sources page explains. */
  readonly mark: string
  readonly title: string
  readonly children?: ReactNode
}

/* A thing this page knows from outside the records, marked as such. */
export function Cite({ href, mark, title }: CiteProps) {
  return (
    <sup className="cite">
      <a href={href} target="_blank" rel="noopener" title={title}>{mark}</a>
    </sup>
  )
}
