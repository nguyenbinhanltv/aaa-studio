import { combatAudio, type AudioVoiceHandle } from './audio/combatAudioEngine'
import {
  BGM_SLOTS,
  COMBAT_AUDIO_SLOTS,
  LEGACY_SOUND_MAP,
  type BgmSlot,
  type SfxSlot,
} from './audio/combatAudioSlots'

export { combatAudio }
export type { BgmSlot, SfxSlot, AudioVoiceHandle as Voice }
export type { AudioEngineStatus, AudioMixState } from './audio/combatAudioEngine'
export { ALL_COMBAT_AUDIO_SLOTS, BGM_SLOTS, COMBAT_AUDIO_SLOTS } from './audio/combatAudioSlots'

const LEVEL = 0.34
const OPEN = 19000

export let muted = combatAudio.isMuted

combatAudio.subscribe((state) => {
  muted = state.muted
})

// Showcase capture: nothing plays. Every cue is logged against the video clock
// (capture.t, set by the frame driver) and rendered offline by renderCues.
export type Cue =
  | { t: number; id: number; play: string; rate: number; gain: number }
  | { t: number; id: number; stop: number }
  | { t: number; dilate: number }

export const capture = { on: false, t: 0, log: [] as Cue[] }
let cueId = 0

export function prepare() {
  combatAudio.prepare()
}

export function context() {
  return combatAudio.context()
}

export function unlock() {
  combatAudio.unlock()
}

export function mute() {
  muted = combatAudio.toggleMute()
}

export async function warmAudio() {
  await combatAudio.warm()
}

export function playSlot(
  slot: SfxSlot,
  rate = 1,
  gain = 1,
  opts?: { spread?: number; ignoreCooldown?: boolean },
): AudioVoiceHandle {
  if (capture.on) {
    const id = cueId++
    capture.log.push({ t: capture.t, id, play: slot, rate, gain })
    return {
      stop(fade = 0.04) {
        capture.log.push({ t: capture.t, id, stop: fade })
      },
    }
  }
  return combatAudio.play(slot, rate, gain, opts)
}

export function sound(type: string, rate = 1, gain = 1): AudioVoiceHandle {
  if (type in COMBAT_AUDIO_SLOTS) {
    return playSlot(type as SfxSlot, rate, gain)
  }
  if (type === 'step' || type === 'rise') {
    if (capture.on) {
      const id = cueId++
      capture.log.push({ t: capture.t, id, play: type, rate, gain })
      return {
        stop(fade = 0.04) {
          capture.log.push({ t: capture.t, id, stop: fade })
        },
      }
    }
    return combatAudio.playExtra(type, rate, gain)
  }
  const mapped = LEGACY_SOUND_MAP[type]
  if (mapped) return playSlot(mapped, rate, gain)
  return { stop() {} }
}

// A buffer another module computed itself: same mix bus, same mute & voice caps.
export function emit(buffer: AudioBuffer, rate = 1, gain = 1) {
  if (capture.on) return
  combatAudio.playBuffer(buffer, rate, gain)
}

export function setBgm(slot: BgmSlot, fadeSec = 0.35) {
  if (capture.on) return
  combatAudio.setBgm(slot, fadeSec)
}

export function soundtrack(stage: number) {
  if (capture.on) return
  const slot = BGM_SLOTS[Math.max(0, Math.min(BGM_SLOTS.length - 1, Math.floor(stage)))]
  if (slot) combatAudio.setBgm(slot, 0.34)
}

export function setFlightWind(active: boolean, glideIntensity = 0) {
  if (capture.on) return
  combatAudio.setFlightWind(active, glideIntensity)
}

export function dilate(seconds: number) {
  if (capture.on) {
    capture.log.push({ t: capture.t, dilate: seconds })
    return
  }
  combatAudio.dilate(seconds)
}

// Offline showcase rendering (unchanged graph: low-pass -> compressor -> master).
function offlineBus(c: BaseAudioContext) {
  const out = c.createGain()
  out.gain.value = LEVEL
  out.connect(c.destination)
  const glue = c.createDynamicsCompressor()
  glue.threshold.value = -12
  glue.knee.value = 8
  glue.ratio.value = 4
  glue.attack.value = 0.003
  glue.release.value = 0.18
  glue.connect(out)
  const filter = c.createBiquadFilter()
  filter.frequency.value = OPEN
  filter.Q.value = 0.7
  filter.connect(glue)
  return { filter, out }
}

function offlineMuffle(
  filter: BiquadFilterNode,
  t: number,
  seconds: number,
  from: number,
  peak: number,
) {
  const f = filter.frequency
  const q = filter.Q
  f.cancelScheduledValues(t)
  q.cancelScheduledValues(t)
  f.setValueAtTime(Math.max(600, from), t)
  f.exponentialRampToValueAtTime(560, t + 0.07)
  f.setValueAtTime(560, t + seconds)
  f.exponentialRampToValueAtTime(OPEN, t + seconds + 0.42)
  q.setValueAtTime(peak, t)
  q.linearRampToValueAtTime(5.5, t + 0.07)
  q.setValueAtTime(5.5, t + seconds)
  q.linearRampToValueAtTime(0.7, t + seconds + 0.3)
}

const WIND = 0.11

export async function renderCues(log: Cue[], seconds: number) {
  const rate = 48000
  const c = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate)
  const { filter } = offlineBus(c)
  const voices = new Map<number, { src: AudioBufferSourceNode; amp: GainNode }>()
  for (const cue of [...log].sort((a, b) => a.t - b.t)) {
    const t = Math.max(0, cue.t)
    if ('play' in cue) {
      const key = LEGACY_SOUND_MAP[cue.play] ?? cue.play
      const buffer = combatAudio.getRenderBuffer(key)
      const skip = (t - cue.t) * cue.rate
      if (!buffer || skip >= buffer.duration || cue.t >= seconds) continue
      const src = c.createBufferSource()
      const amp = c.createGain()
      const pan = c.createStereoPanner()
      src.buffer = buffer
      src.playbackRate.value = cue.rate
      amp.gain.value = cue.gain
      pan.pan.value = /slash|lunge|rift/.test(key) ? (cue.id % 2 ? 0.16 : -0.16) : 0
      src.connect(amp).connect(pan).connect(filter)
      src.start(t, skip)
      voices.set(cue.id, { src, amp })
    } else if ('stop' in cue) {
      const v = voices.get(cue.id)
      if (!v) continue
      v.amp.gain.setValueAtTime(v.amp.gain.value, t)
      v.amp.gain.linearRampToValueAtTime(0, t + cue.stop)
      v.src.stop(t + cue.stop + 0.01)
    } else {
      offlineMuffle(filter, t, cue.dilate, OPEN, 0.7)
    }
  }
  const noise = c.createBuffer(2, rate * 7, rate)
  let seed = 0x2f6e2b1
  for (let ch = 0; ch < 2; ch++) {
    const d = noise.getChannelData(ch)
    for (let i = 0; i < d.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      d[i] = seed / 2147483648 - 1
    }
  }
  const wind = c.createBufferSource()
  const body = c.createBiquadFilter()
  const air = c.createBiquadFilter()
  const level = c.createGain()
  const n = Math.ceil(seconds * 5) + 1
  const gust = new Float32Array(n)
  const tone = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const x = i / 5
    const g =
      0.5 +
      0.28 * Math.sin(x * 0.41 + 1.3) +
      0.16 * Math.sin(x * 1.07 + 0.4) +
      0.06 * Math.sin(x * 2.9)
    gust[i] = WIND * (0.45 + 0.55 * g)
    tone[i] = 330 + 300 * g
  }
  wind.buffer = noise
  wind.loop = true
  body.type = 'bandpass'
  body.Q.value = 0.5
  body.frequency.setValueCurveAtTime(tone, 0, seconds)
  air.type = 'lowpass'
  air.frequency.value = 2400
  level.gain.setValueCurveAtTime(gust, 0, seconds)
  wind.connect(body).connect(air).connect(level).connect(filter)
  wind.start(0)
  return c.startRendering()
}
