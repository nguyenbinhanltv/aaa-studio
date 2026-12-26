// Harbour's sound: its mixer, the speaker button of its page and what it hands the sound library. The setting is the one
// every project's page keeps for this address, so a page muted once stays so.
import type { AudioCapability, AudioVoiceHandle, Sound, SoundLibrary } from '../../../packages/project-api/audio'
import { say } from '../../../packages/project-api/words'
import type { Pcm } from '../../../packages/audio/dsp'
import { CRANE_SOUNDS } from '../content/crane'
import { TAKES } from '../content/keeper'
import { ROWS, SOUNDS, type SoundKey } from '../content/sounds'

const KEY = 'vesper_audio_mix_v1'
const NONE: AudioVoiceHandle = { stop() {} }
type Bus = 'master' | 'sfx'
const stored = (): { muted?: boolean } & { [bus in Bus]?: number } => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? '{}') ?? {}
  } catch {
    return {}
  }
}

export function mixer() {
  let muted = !!stored().muted, hushed = false, listening = false, levels: Record<string, number> = {}
  const volumes = { master: stored().master ?? 1, sfx: stored().sfx ?? 1 }
  let out: { context: AudioContext; mix: GainNode; speakers: GainNode } | undefined
  /** What began while a film listened: it ends with it, or its last sound would ring on from the speakers of a muted page. */
  const filmed = new Set<AudioBufferSourceNode>()
  const heard = new Set<(mix: { muted: boolean }) => void>(), buffers = new Map<string, AudioBuffer>()
  const silent = () => !listening && (muted || hushed)
  /** Made the first time something sounds, never with the page. */
  const open = () => {
    if (!out) {
      const context = new AudioContext(), mix = context.createGain(), speakers = context.createGain()
      mix.gain.value = volumes.master * volumes.sfx
      mix.connect(speakers).connect(context.destination)
      out = { context, mix, speakers }
    }
    return out
  }
  const seedOf = (key: SoundKey, variant = 0) => 11 + 97 * ROWS.findIndex(([k]) => k === key) + variant
  const pcm = (key: SoundKey, variant?: number): Pcm => SOUNDS[key].make(seedOf(key, variant))
  function buffer(key: SoundKey) {
    if (!buffers.has(key)) {
      const { l, r, sr } = pcm(key), b = new AudioBuffer({ numberOfChannels: 2, length: l.length, sampleRate: sr })
      ;[l, r].forEach((side, i) => b.getChannelData(i).set(side))
      buffers.set(key, b)
    }
    return buffers.get(key)!
  }
  function sound(b: AudioBuffer, gain: number, when = 0): AudioVoiceHandle {
    if (silent() || !gain) return NONE
    const { context, mix } = open(), level = context.createGain(), source = new AudioBufferSourceNode(context, { buffer: b })
    if (context.state === 'suspended') void context.resume()
    level.gain.value = gain
    source.connect(level).connect(mix)
    source.start(when)
    if (listening) filmed.add(source)
    return {
      stop(fade = 0.02) {
        level.gain.setTargetAtTime(0, context.currentTime, fade / 3)
        source.stop(context.currentTime + fade)
      },
    }
  }
  const levelOf = (key: string) => levels[key] ?? 1
  const gainOf = (key: SoundKey) => (SOUNDS[key] as { gain?: number }).gain ?? 1
  const play = (key: SoundKey) => (silent() ? NONE : sound(buffer(key), gainOf(key) * levelOf(key)))

  const button = document.getElementById('mute')
  const draw = () => {
    button?.setAttribute('aria-label', say('Sound off', 'Tắt tiếng'))
    button?.setAttribute('aria-pressed', String(muted))
    if (button) button.innerHTML = `<svg viewBox="0 0 48 48"><path d="M6 19H14L24 10V38L14 29H6Z ${muted ? 'M31 19L42 30M31 30L42 19' : 'M30 17Q37 24 30 31'}"/></svg>`
    for (const tell of heard) tell({ muted })
  }
  const keep = (change: Partial<ReturnType<typeof stored>>) => {
    localStorage.setItem(KEY, JSON.stringify({ ...stored(), ...change }))
    draw()
  }
  const mute = (on: boolean) => keep({ muted: (muted = on) })
  button?.addEventListener('click', () => mute(!muted))
  draw()

  const SOURCES = { slot: say('Made in code', 'Dựng bằng mã'), sample: say('Samples', 'Mẫu âm') }
  const catalogue: Sound[] = ROWS.map(([key, row]) => ({
    id: `${row.sample ? 'sample' : 'slot'}:${key}`, key, source: row.sample ? 'sample' : 'slot', group: row.group, label: row.label,
    variants: row.variants ?? 1, params: [], sample: row.sample, gain: row.gain,
  }))
  const uses = [
    ...TAKES.flatMap((t) => (t.sounds ?? []).map(([, key]) => ({ key, who: say('Harbour keeper', 'Người gác cảng'), move: t.label, file: 'projects/harbour/content/keeper.ts' }))),
    ...CRANE_SOUNDS.map(([move, key]) => ({ key, who: say('Quay crane', 'Cần cẩu bến'), move, file: 'projects/harbour/content/crane.ts' })),
  ]
  const library: SoundLibrary = {
    SOURCES,
    catalogue: () => catalogue,
    usesOf: (key) => uses.filter((u) => u.key === key),
    samplesOf: (key) => ((SOUNDS[key as SoundKey] as { mixes?: string[] } | undefined)?.mixes ?? []).map((k) => 'sample:' + k),
    render: async (s, variant) => pcm(s.key as SoundKey, variant),
    performs: (s) => !s.sample,
    perform: async (s) => (silent() ? null : play(s.key as SoundKey)),
    output: {
      get isMuted() {
        return silent()
      },
      unlock: () => void open().context.resume(),
      subscribe(tell) {
        heard.add(tell)
        tell({ muted })
      },
      context: () => open().context,
      play: (b, gain, on) => sound(b, gain * (on ? levelOf(on.sound.key) : 1), on?.at),
    },
  }
  const capability: AudioCapability = {
    sounds: async () => library,
    hush: (on) => void (hushed = on),
    async listen() {
      const { context, mix, speakers } = open()
      await context.resume()
      listening = true
      speakers.gain.value = 0
      return {
        mix,
        async ready() {
          for (const [key] of ROWS) buffer(key)
        },
        end() {
          listening = false
          for (const source of filmed) source.stop()
          filmed.clear()
          speakers.gain.value = 1
        },
      }
    },
  }
  return {
    play,
    capability,
    mute,
    muted: () => muted,
    /** How loud a bus is, 0 to 1; with a number, sets it. */
    volume(bus: Bus, to?: number) {
      if (to !== undefined) {
        volumes[bus] = to
        if (out) out.mix.gain.value = volumes.master * volumes.sfx
        keep({ [bus]: to })
      }
      return volumes[bus]
    },
    watch(changed: () => void) {
      heard.add(changed)
      return () => void heard.delete(changed)
    },
    levels: (to: Record<string, number>) => void (levels = to),
    suspend: () => void out?.context.suspend(),
    resume: () => void out?.context.resume(),
    dispose: () => void out?.context.close(),
  }
}
