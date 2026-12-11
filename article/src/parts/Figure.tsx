import type { ReactNode } from "react"

export interface FigureProps {
  /** A file in the page's assets, without its extension. */
  readonly file: string
  readonly alt: string
  readonly children?: ReactNode
}

/* A picture from outside the records, with the line that says so. */
export function Figure({ file, alt, children }: FigureProps) {
  return (
    <figure className="portrait">
      <img src={`assets/${file}.jpg`} alt={alt} />
      <figcaption>{children}</figcaption>
    </figure>
  )
}
