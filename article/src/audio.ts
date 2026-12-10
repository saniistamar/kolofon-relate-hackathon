/* Sound, off unless the reader asks for it (K22). A small generative
   ring: soft partials at quiet intervals, faded in and out.
   The AudioContext is created on the first gesture and resumed there;
   the control's state follows what the page actually delivers (F5). */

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

  function ring(): void {
    if (!out || !ctx || button.getAttribute("aria-pressed") !== "true") return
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
    ringing = window.setTimeout(ring, 1700 + Math.random() * 2900)
  }

  async function enable(): Promise<boolean> {
    try {
      ctx = ctx ?? new AudioContext()
      await ctx.resume()
      out = ctx.createGain()
      out.gain.value = 0
      out.connect(ctx.destination)
      out.gain.setTargetAtTime(0.17, ctx.currentTime, 0.85)
      ring()
      return ctx.state === "running"
    } catch {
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
    setOn(await enable())
  }

  button.addEventListener("click", () => {
    void toggle()
  })
  return { toggle: () => void toggle(), on: () => button.getAttribute("aria-pressed") === "true" }
}
