import { useCallback, useEffect, useMemo, useState } from "react"
import { Chapter } from "./Chapter"
import { Chapters } from "./Chapters"
import { Cover } from "./Cover"
import { DataContext } from "./data"
import { Header } from "./Header"
import { ReaderContext, type Reader } from "./numbers"
import { Sources } from "./Sources"
import { addressOf, byId, read, type ChapterEntry, type EvidenceEntry } from "./store"
import type { ArticleData, Chapter as ChapterContent } from "./types"

export interface ArticleProps {
  readonly chapters: readonly ChapterContent[]
  readonly data: ArticleData
}

/* The page. It numbers the chapters, remembers which evidence each one has
   open, follows the address, and puts the parts together. No words and no
   numbers live here. */
export function Article({ chapters, data }: ArticleProps) {
  const entries = useMemo(() => read(chapters), [chapters])
  const numbers = useMemo(() => byId(entries), [entries])
  const [open, setOpen] = useState<Readonly<Record<number, number>>>({})
  const [current, setCurrent] = useState(0)
  const [sheet, setSheet] = useState(false)

  const openEvidence = useCallback((evidence: EvidenceEntry) => {
    setOpen((before) => ({ ...before, [evidence.chapter]: evidence.number }))
    const entry = entries[evidence.chapter - 1]
    if (entry === undefined) return
    const section = document.getElementById(addressOf(entry))
    if (section !== null) {
      const box = section.getBoundingClientRect()
      if (box.top < -8 || box.bottom > window.innerHeight + 8) {
        section.scrollIntoView({ behavior: "smooth", block: "start" })
      }
    }
    history.replaceState(null, "", `#e=${encodeURIComponent(evidence.id ?? String(evidence.number))}`)
  }, [entries])

  const openedIn = useCallback((chapter: number): number | null => {
    return open[chapter] ?? entries[chapter - 1]?.evidence[0]?.number ?? null
  }, [open, entries])

  const reader = useMemo<Reader>(
    () => ({ numbers, open: openEvidence, openedIn }),
    [numbers, openEvidence, openedIn],
  )

  /* #e=<id> opens that evidence, in whatever chapter it sits. */
  useEffect(() => {
    const match = /^#e=(.+)$/.exec(window.location.hash)
    if (match === null) return
    const key = decodeURIComponent(match[1] ?? "")
    const evidence = numbers.get(key) ?? entries.flatMap((entry) => entry.evidence).find((one) => String(one.number) === key)
    if (evidence !== undefined) openEvidence(evidence)
  }, [entries, numbers, openEvidence])

  /* The chapter in view: the one crossing the middle of the screen. */
  useEffect(() => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-chapter]"))
    const observer = new IntersectionObserver((found) => {
      for (const record of found) {
        if (!record.isIntersecting) continue
        const number = Number((record.target as HTMLElement).dataset["chapter"])
        if (Number.isFinite(number) && number > 0) setCurrent(number)
      }
    }, { rootMargin: "-45% 0px -55% 0px" })
    for (const section of sections) observer.observe(section)
    return () => observer.disconnect()
  }, [entries])

  const at: ChapterEntry | undefined = current > 0 ? entries[current - 1] : undefined

  return (
    <DataContext.Provider value={data}>
      <ReaderContext.Provider value={reader}>
        <Header
          current={current}
          total={entries.length}
          kicker={at?.kicker ?? ""}
          onChapters={() => setSheet(true)}
        />
        <Cover data={data} first={entries[0]} />
        <main id="walk">
          {entries.map((entry) => <Chapter key={entry.number} entry={entry} />)}
        </main>
        <Sources data={data} />
        <Chapters entries={entries} open={sheet} onClose={() => setSheet(false)} />
      </ReaderContext.Provider>
    </DataContext.Provider>
  )
}
