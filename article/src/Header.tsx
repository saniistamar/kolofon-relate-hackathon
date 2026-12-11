import { useEffect, useRef, useState } from "react"
import { initSound } from "./audio"

function pad(n: number): string {
  return String(n).padStart(2, "0")
}

export interface HeaderProps {
  readonly current: number
  readonly total: number
  readonly kicker: string
  readonly onChapters: () => void
}

/* The masthead: the wordmark, the chapter in view, the progress line, and
   the three ways out — sound, the chapter index, the explorer. */
export function Header({ current, total, kicker, onChapters }: HeaderProps) {
  const [reading, setReading] = useState(false)
  const bar = useRef<HTMLElement | null>(null)
  const soundButton = useRef<HTMLButtonElement | null>(null)
  const soundLabel = useRef<HTMLSpanElement | null>(null)

  useEffect(() => {
    const update = (): void => {
      const span = document.documentElement.scrollHeight - window.innerHeight
      const progress = span > 0 ? Math.min(1, Math.max(0, window.scrollY / span)) : 0
      if (bar.current !== null) bar.current.style.transform = `scaleX(${progress})`
      setReading(window.scrollY > window.innerHeight * 0.55)
    }
    update()
    window.addEventListener("scroll", update, { passive: true })
    window.addEventListener("resize", update)
    return () => {
      window.removeEventListener("scroll", update)
      window.removeEventListener("resize", update)
    }
  }, [])

  useEffect(() => {
    if (soundButton.current === null || soundLabel.current === null) return
    initSound(soundButton.current, soundLabel.current)
  }, [])

  return (
    <header className={`top${reading ? " reading" : ""}`}>
      <a className="logo" href="#cover">
        <img src="/mark.svg" alt="" />
        Kolofon
      </a>
      <button className="current" onClick={onChapters} hidden={!reading || current === 0} aria-label="Current chapter, and the index">
        <span>{pad(current)} / {pad(total)}</span>
        <i />
        <span>{kicker}</span>
      </button>
      <nav className="actions">
        <button className="sound" ref={soundButton} aria-pressed="false" aria-label="Enable sound">
          <svg width="25" height="24" viewBox="0 0 25 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M2 9v6" /><path d="M6 5v14" /><path d="M10 8v8" />
            <path d="M14 3v18" /><path d="M18 7v10" /><path d="M22 10v4" />
          </svg>
          <span ref={soundLabel}>Sound off</span>
        </button>
        <a href="https://kolofon-explorer.pages.dev/" target="_blank" rel="noopener">Explorer</a>
        <button onClick={onChapters}>
          Chapters
          <svg viewBox="0 0 26 14" width="24" height="16" aria-hidden="true">
            <path d="M0 3H26M0 11H26" stroke="currentColor" strokeWidth="1.6" />
          </svg>
        </button>
      </nav>
      <i className="progress"><i ref={bar} /></i>
    </header>
  )
}
