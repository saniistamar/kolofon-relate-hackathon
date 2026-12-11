import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Chapters } from "./Chapters"
import { Cover } from "./Cover"
import { DataContext } from "./data"
import { GraphView } from "./GraphView"
import { Header } from "./Header"
import { ReaderContext, type Reader } from "./numbers"
import { Sources } from "./Sources"
import { Story } from "./Story"
import { addressOf, byId, read, type ChapterEntry, type EvidenceEntry } from "./store"
import type { Jump } from "./stage"
import type { ArticleData, Chapter as ChapterContent } from "./types"

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export interface ArticleProps {
  readonly chapters: readonly ChapterContent[]
  readonly data: ArticleData
}

/* The page. It numbers the chapters, remembers which evidence each one has
   open, follows the address, and puts the parts together. No words and no
   numbers live here.

   One stage carries the whole story. Native scroll picks the step, and
   the step tells this page which chapter is in view and which evidence
   is open, so a citation's underline follows the reader. */
export function Article({ chapters, data }: ArticleProps) {
  const entries = useMemo(() => read(chapters), [chapters])
  const numbers = useMemo(() => byId(entries), [entries])
  const items = useMemo(
    () => entries.flatMap((entry) => entry.evidence.map((evidence) => ({ entry, evidence }))),
    [entries],
  )
  const [open, setOpen] = useState<Readonly<Record<number, number>>>({})
  const [current, setCurrent] = useState(0)
  const [sheet, setSheet] = useState(false)
  const [view, setView] = useState<EvidenceEntry | null>(null)
  const [still, setStill] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches)
  const [pending, setPending] = useState<string | null>(null)
  const [atEnd, setAtEnd] = useState(false)
  const moveChapter = useRef<Jump | null>(null)

  useEffect(() => {
    document.documentElement.classList.toggle("still", still)
  }, [still])

  const openEvidence = useCallback((evidence: EvidenceEntry, instant = false) => {
    setOpen((before) => ({ ...before, [evidence.chapter]: evidence.number }))
    const entry = entries[evidence.chapter - 1]
    if (entry === undefined) return
    const key = `e=${evidence.id ?? evidence.number}`
    const target = document.getElementById(key) ?? document.getElementById(addressOf(entry))
    if (target !== null) {
      const active = document.querySelector<HTMLElement>(".beat.active")
      const onThisStep = active?.dataset["evidence"] === String(evidence.number)
      const box = target.getBoundingClientRect()
      const away = box.top < -8 || box.bottom > window.innerHeight + 8
      /* On the stage a panel lives in its own step, so a reference goes
         to that step. Reduced motion lays the steps out; there the old
         rule stands and the page moves only when the line is off screen. */
      if (still ? away : !onThisStep) {
        target.scrollIntoView({ behavior: instant ? "instant" : "smooth", block: "start" })
      }
    }
    history.replaceState(null, "", `#${key}`)
  }, [entries, still])

  const openedIn = useCallback((chapter: number): number | null => {
    return open[chapter] ?? entries[chapter - 1]?.evidence[0]?.number ?? null
  }, [open, entries])

  const reader = useMemo<Reader>(
    () => ({ numbers, open: openEvidence, openedIn }),
    [numbers, openEvidence, openedIn],
  )

  /* The step in view is the chapter in view and the evidence open. */
  const onStep = useCallback((index: number) => {
    if (index < 0) {
      setCurrent(0)
      return
    }
    const item = items[index]
    if (item === undefined) return
    setCurrent(item.entry.number)
    setOpen((before) => (before[item.entry.number] === item.evidence.number
      ? before
      : { ...before, [item.entry.number]: item.evidence.number }))
  }, [items])

  const goChapter = useCallback((entry: ChapterEntry) => {
    const navigate = (instant: boolean): void => {
      const target = document.getElementById(addressOf(entry))
      if (target !== null) {
        target.scrollIntoView({ behavior: instant ? "instant" : still ? "auto" : "smooth", block: "start" })
      }
      history.replaceState(null, "", `#${addressOf(entry)}`)
    }
    if (moveChapter.current?.(entry.number, navigate) !== true) navigate(false)
  }, [still])

  const goSources = useCallback(() => {
    document.getElementById("sources")?.scrollIntoView({ behavior: still ? "auto" : "smooth", block: "start" })
  }, [still])

  const toggleMotion = useCallback((next: boolean) => {
    const entry = current > 0 ? entries[current - 1] : entries[0]
    const evidence = entry?.evidence.find((one) => one.number === (open[entry.number] ?? entry.evidence[0]?.number))
    setPending(evidence === undefined ? null : `e=${evidence.id ?? evidence.number}`)
    setStill(next)
  }, [current, entries, open])

  /* Switching motion re-lays the page; the reader keeps their place. */
  useEffect(() => {
    if (pending === null) return
    const frame = requestAnimationFrame(() => {
      document.getElementById(pending)?.scrollIntoView({ behavior: "instant", block: "start" })
      setPending(null)
    })
    return () => cancelAnimationFrame(frame)
  }, [pending])

  /* #e=<id> opens that evidence on arrival, in whatever chapter it sits. */
  const arrived = useRef(false)
  useEffect(() => {
    if (arrived.current) return
    arrived.current = true
    const match = /^#e=(.+)$/.exec(window.location.hash)
    if (match === null) return
    const key = decodeURIComponent(match[1] ?? "")
    const evidence = numbers.get(key) ?? entries.flatMap((entry) => entry.evidence).find((one) => String(one.number) === key)
    if (evidence !== undefined) openEvidence(evidence, true)
  }, [entries, numbers, openEvidence])

  /* Under reduced motion the steps are stacked, so the chapter in view is
     the one crossing the middle of the screen. */
  useEffect(() => {
    if (!still) return
    const beats = Array.from(document.querySelectorAll<HTMLElement>(".beat"))
    const observer = new IntersectionObserver((found) => {
      for (const record of found) {
        if (!record.isIntersecting) continue
        const beat = record.target as HTMLElement
        const chapter = Number(beat.dataset["chapter"])
        const evidence = Number(beat.dataset["evidence"])
        if (!Number.isFinite(chapter) || chapter < 1) continue
        setCurrent(chapter)
        setOpen((before) => (before[chapter] === evidence ? before : { ...before, [chapter]: evidence }))
      }
    }, { rootMargin: "-45% 0px -55% 0px" })
    for (const beat of beats) observer.observe(beat)
    return () => observer.disconnect()
  }, [still, entries])

  /* The rail belongs to the story; it goes when the notes arrive. */
  useEffect(() => {
    const footer = document.getElementById("sources")
    if (footer === null) return
    const observer = new IntersectionObserver((found) => {
      setAtEnd(found.some((record) => record.isIntersecting))
    })
    observer.observe(footer)
    return () => observer.disconnect()
  }, [])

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
        <Cover data={data} first={entries[0]} still={still} />
        <Story
          entries={entries}
          still={still}
          current={current}
          onStep={onStep}
          moveChapter={moveChapter}
          onChapter={goChapter}
          onSources={goSources}
          onGraph={setView}
        />
        <nav className={atEnd ? "rail gone" : "rail"} aria-label="Jump to chapter">
          {entries.map((entry) => (
            <button
              key={entry.number}
              type="button"
              aria-label={`Chapter ${entry.number}, ${entry.title}`}
              aria-current={current === entry.number ? "step" : undefined}
              onClick={() => goChapter(entry)}
            >
              <i />
              <span>{pad(entry.number)} · {entry.title}</span>
            </button>
          ))}
        </nav>
        <Sources data={data} />
        <Chapters
          entries={entries}
          open={sheet}
          onClose={() => setSheet(false)}
          still={still}
          onStill={toggleMotion}
        />
        {view === null ? null : (
          <GraphView
            evidence={view}
            chapter={entries[view.chapter - 1]?.title ?? ""}
            onClose={() => setView(null)}
          />
        )}
      </ReaderContext.Provider>
    </DataContext.Provider>
  )
}
