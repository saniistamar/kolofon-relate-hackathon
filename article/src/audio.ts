/* Sound, off unless the reader asks for it (K22). A small generative
   ring: soft partials at quiet intervals, faded in and out. */

export interface Sound {
  toggle(): void
  on(): boolean
}

export function initSound(button: HTMLButtonElement, label: HTMLElement): Sound {
  const ctx = new AudioContext()
  let out: GainNode | null = null
  let ringing = 0

  function ring(): void {
    if (!out || button.getAttribute("aria-pressed") !== "true") return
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

  function toggle(): void {
    if (button.getAttribute("aria-pressed") === "true") {
      button.setAttribute("aria-pressed", "false")
      button.setAttribute("aria-label", "Enable sound")
      label.textContent = "Sound off"
      button.classList.remove("on")
      if (out) {
        out.gain.setTargetAtTime(0, ctx.currentTime, 0.16)
      }
      window.clearTimeout(ringing)
      return
    }
    button.setAttribute("aria-pressed", "true")
    button.setAttribute("aria-label", "Mute sound")
    label.textContent = "Sound on"
    button.classList.add("on")
    out = ctx.createGain()
    out.gain.value = 0
    out.connect(ctx.destination)
    out.gain.setTargetAtTime(0.17, ctx.currentTime, 0.85)
    ring()
  }

  button.addEventListener("click", toggle)
  return { toggle, on: () => button.getAttribute("aria-pressed") === "true" }
}
