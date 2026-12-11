import type { ChapterEntry } from "./store"

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export interface ProseProps {
  readonly entry: ChapterEntry
}

/* The words: the number, where and when, the title, the paragraph. The
   paragraph is the chapter's own JSX; its <Ref> marks open a tab. */
export function Prose({ entry }: ProseProps) {
  return (
    <div className="prose">
      <p className="kicker">{pad(entry.number)} · {entry.kicker}</p>
      <h2>{entry.title}</h2>
      <p>{entry.prose}</p>
    </div>
  )
}
