import type { ChapterEntry } from "./store"

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export interface ProseProps {
  readonly entry: ChapterEntry
}

/* The words: the number, where and when, the title, and the primer: a
   few short paragraphs that set the reader up for the widget. The
   paragraphs are the chapter's own JSX; a <Ref> in them opens a tab. */
export function Prose({ entry }: ProseProps) {
  return (
    <div className="prose">
      <p className="kicker">{pad(entry.number)} · {entry.kicker}</p>
      <h2>{entry.title}</h2>
      <div className="words">{entry.prose}</div>
    </div>
  )
}
