/* Sound, off unless the reader asks for it (K22). A small generative
   ring: soft partials at quiet intervals, faded in and out.
   The AudioContext is created on the first gesture and resumed there;
   the control's state follows what the page actually delivers. The
   state is set before the first ring is scheduled (F3), and a stale
   gain node is disconnected on re-enable so toggles do not leak. */

export interface Sound {
  toggle(): void
  on(): boolean
}

export function initSound(button: HTMLButtonElement, label: HTMLElement): Sound {
  let ctx: AudioContext | null = null
  let out: GainNode | null = null
  let ringing = 0

  function setOn(on: boolean): void {
    button.setAttribute("aria-pressed", String(on))
    button.setAttribute("aria-label", on ? "Mute sound" : "Enable sound")
    label.textContent = on ? "Sound on" : "Sound off"
    button.classList.toggle("on", on)
  }

  /* A ring plays and schedules the next one. The state guard lives in
     the scheduler below, not here: ring() must never be blocked by the
     state it is about to run under. */
  function ring(): void {
    if (!out || !ctx) return
    const base = [146.83, 220, 293.66, 329.63, 440, 587.33][Math.floor(Math.random() * 6)] ?? 220
    for (const i of [1, 2.005, 3.01]) {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const t = ctx.currentTime
      osc.frequency.value = base * i
      osc.connect(gain)
      gain.connect(out)
      gain.gain.setValueAtTime(0.0001, t)
      gain.gain.exponentialRampToValueAtTime(0.28 / (i * i), t + 0.057)
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 7 / i)
      osc.start(t)
      osc.stop(t + 7.1)
    }
    ringing = window.setTimeout(() => {
      if (button.getAttribute("aria-pressed") === "true") ring()
    }, 1700 + Math.random() * 2900)
  }

  async function enable(): Promise<boolean> {
    try {
      ctx = ctx ?? new AudioContext()
      await ctx.resume()
      out?.disconnect()
      out = ctx.createGain()
      out.gain.value = 0
      out.connect(ctx.destination)
      out.gain.setTargetAtTime(0.17, ctx.currentTime, 0.85)
      setOn(true)
      ring()
      return ctx.state === "running"
    } catch {
      setOn(false)
      return false
    }
  }

  async function toggle(): Promise<void> {
    if (button.getAttribute("aria-pressed") === "true") {
      setOn(false)
      window.clearTimeout(ringing)
      if (out && ctx) {
        out.gain.setTargetAtTime(0, ctx.currentTime, 0.16)
      }
      return
    }
    await enable()
  }

  button.addEventListener("click", () => {
    void toggle()
  })
  return { toggle: () => void toggle(), on: () => button.getAttribute("aria-pressed") === "true" }
}
