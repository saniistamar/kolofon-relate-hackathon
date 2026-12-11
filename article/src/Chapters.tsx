import { useEffect, useRef } from "react"
import { addressOf, type ChapterEntry } from "./store"

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export interface ChaptersProps {
  readonly entries: readonly ChapterEntry[]
  readonly open: boolean
  readonly onClose: () => void
}

/* The index: every chapter, in order, by number, name and place. */
export function Chapters({ entries, open, onClose }: ChaptersProps) {
  const dialog = useRef<HTMLDialogElement | null>(null)

  useEffect(() => {
    const element = dialog.current
    if (element === null) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])

  const go = (entry: ChapterEntry): void => {
    onClose()
    document.getElementById(addressOf(entry))?.scrollIntoView({ behavior: "smooth" })
  }

  return (
    <dialog ref={dialog} aria-labelledby="chapters-title" onClose={onClose} onClick={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <div className="sheetHead">
        <h2 id="chapters-title">Chapters</h2>
        <button className="close" onClick={onClose} aria-label="Close">
          <svg viewBox="0 0 30 30" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.4">
            <path d="M5 5L25 25M25 5L5 25" />
          </svg>
        </button>
      </div>
      <nav>
        {entries.map((entry) => (
          <a key={entry.number} href={`#${addressOf(entry)}`} onClick={(event) => {
            event.preventDefault()
            go(entry)
          }}>
            <small>{pad(entry.number)}</small>
            <span>{entry.title}</span>
            <span>{entry.kicker}</span>
          </a>
        ))}
      </nav>
      <div className="secondary">
        <a href="#sources" onClick={(event) => {
          event.preventDefault()
          onClose()
          document.getElementById("sources")?.scrollIntoView({ behavior: "smooth" })
        }}>Sources &amp; notes</a>
      </div>
    </dialog>
  )
}
