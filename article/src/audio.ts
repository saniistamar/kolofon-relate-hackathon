/* The recording the designer supplied: Xylophone by adamfk, Freesound
   83614, CC0. The phrases are joined at the measured repeat so the loop
   is phase aligned, and a raised-cosine crossfade of two seconds carries
   the seam. The recording is not fetched until the reader asks for it:
   sound is off unless asked (K22), and the page opens without a network
   request it did not ask the reader for.

   The control follows what actually plays. A refused context leaves the
   button saying so, and the next click retries. */

const MEASURED_RATE = 44_100
const MEASURED_PERIOD = 2_649_485

export interface Sound {
  toggle(): void
  on(): boolean
}

/* The seam, in samples, for a recording at any rate. Written back into
   the decoded buffer: the phrase before the loop point is crossfaded
   onto the phrase after the period. */
export function joinPhrases(buffer: AudioBuffer): { loopStart: number; loopEnd: number } {
  const rate = buffer.sampleRate
  const period = Math.round((MEASURED_PERIOD * rate) / MEASURED_RATE)
  const start = 2 * rate
  const fade = 2 * rate
  if (buffer.length < period + start + fade) throw new Error("incomplete recording")
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const pcm = buffer.getChannelData(channel)
    for (let i = 0; i < fade; i += 1) {
      const t = (1 - Math.cos((Math.PI * i) / (fade - 1))) / 2
      const j = start + i
      pcm[j + period] = pcm[j + period]! * (1 - t) + pcm[j]! * t
    }
  }
  return { loopStart: (start + fade) / rate, loopEnd: (period + start + fade) / rate }
}

export function initSound(button: HTMLButtonElement, label: HTMLElement): Sound {
  let ctx: AudioContext | null = null
  let gain: GainNode | null = null
  let source: AudioBufferSourceNode | null = null
  let status: "off" | "loading" | "on" | "error" = "off"

  function show(next: typeof status): void {
    status = next
    const playing = next === "on"
    button.setAttribute("aria-pressed", String(playing))
    button.setAttribute(
      "aria-label",
      next === "error" ? "Retry sound" : playing ? "Mute sound" : "Enable sound",
    )
    label.textContent = next === "error" ? "Retry sound" : playing ? "Sound on" : "Sound off"
    button.classList.toggle("on", playing)
    button.classList.toggle("error", next === "error")
  }

  function close(): void {
    ctx?.close().catch(() => undefined)
    ctx = null
    gain = null
    source = null
  }

  async function enable(): Promise<void> {
    if (status === "loading") return
    show("loading")
    try {
      ctx = ctx ?? new AudioContext({ sampleRate: MEASURED_RATE })
      await ctx.resume()
      if (ctx.state !== "running") throw new Error("the context did not start")
      const response = await fetch("assets/xylophone.mp3")
      if (!response.ok) throw new Error("the recording is unavailable")
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer())
      if (ctx !== null && ctx.state !== "running") await ctx.resume()
      const player = ctx
      if (player === null) throw new Error("the context went away")
      gain = player.createGain()
      gain.gain.setValueAtTime(0, player.currentTime)
      gain.connect(player.destination)
      source = player.createBufferSource()
      source.buffer = buffer
      Object.assign(source, joinPhrases(buffer))
      source.loop = true
      source.connect(gain)
      gain.gain.linearRampToValueAtTime(0.32, player.currentTime + 1.8)
      source.start(player.currentTime)
      show(player.state === "running" ? "on" : "error")
    } catch {
      close()
      show("error")
    }
  }

  async function disable(): Promise<void> {
    const player = ctx
    const g = gain
    const s = source
    show("off")
    if (player === null || g === null || s === null) {
      close()
      return
    }
    const now = player.currentTime
    const value = g.gain
    if (typeof value.cancelAndHoldAtTime === "function") value.cancelAndHoldAtTime(now)
    else {
      const held = value.value
      value.cancelScheduledValues(now)
      value.setValueAtTime(held, now)
    }
    value.linearRampToValueAtTime(0, now + 0.65)
    s.onended = () => close()
    try {
      s.stop(now + 0.68)
    } catch {
      close()
    }
  }

  button.addEventListener("click", () => {
    if (status === "on" || status === "loading") void disable()
    else void enable()
  })

  show("off")
  return { toggle: () => button.click(), on: () => status === "on" }
}
