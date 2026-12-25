// Combat audio engine.
//
// Recorded Foley and synthesized layers share one voice. Dialogue stays independent.
import { loadBank, type Bank } from './recordings'
import {
  ALL_COMBAT_AUDIO_SLOTS,
  COMBAT_AUDIO_SLOTS,
  POOLS,
  rowOf,
  type AudioSlotSpec,
  type ExtraRow,
  type ExtraSound,
  type SfxSlot,
} from '../../content/audio/registry'
import { synthJobs, type SynthMsg } from '../../content/audio/sfxSynth'
import type { Pcm } from '../../../../packages/audio/dsp'
import type { Listening } from '../../../../packages/project-api/audio'


const MASTER_HEADROOM = 0.42
const FILTER_OPEN = 19000
const STORAGE_KEY = 'vesper_audio_mix_v1'

const soon = <T>(what: Promise<T>, ms: number) =>
  Promise.race([what, new Promise<never>((_, late) => setTimeout(late, ms, Error('NO_ANSWER')))])
/** While a film listens, what an element plays comes from its file's samples: an element begins late, by another amount each
 *  time, and the samples keep to the mixer's clock. */
function sampled(element: HTMLMediaElement, own: AudioNode, out: AudioNode) {
  const c = out.context as AudioContext
  const level = c.createGain()
  const files = new Map<string, AudioBuffer>()
  let playing: { node: AudioBufferSourceNode; since: number } | undefined
  const stop = () => {
    playing?.node.stop()
    playing = undefined
  }
  const follow = () => {
    const file = files.get(element.src)
    level.gain.value = element.volume
    if (element.paused || !file) return stop()
    const at = element.currentTime
    // The element was put right by a little: the samples need no such thing.
    if (playing && Math.abs(c.currentTime - playing.since - at) < 0.1) return
    stop()
    const node = c.createBufferSource()
    node.buffer = file
    node.connect(level)
    node.start(0, at)
    playing = { node, since: c.currentTime - at }
  }
  const events = ['play', 'pause', 'seeking', 'ended', 'volumechange']
  events.forEach((name) => element.addEventListener(name, follow))
  level.connect(out)
  return {
    /** The file it has now; without one the element is heard itself. */
    async load() {
      const { src } = element
      try {
        if (src && !files.has(src)) files.set(src, await c.decodeAudioData(await (await fetch(src)).arrayBuffer()))
      } finally {
        if (files.has(src)) own.disconnect()
        else own.connect(out)
      }
    },
    end() {
      events.forEach((name) => element.removeEventListener(name, follow))
      stop()
      level.disconnect()
      own.connect(out)
    },
  }
}

/** Optional movement in the stereo field and space for a spoken line.
 * Times are seconds from the scheduled onset, independent of buffer rate. */
export type StrokeMix = {
  from: number
  to: number
  sweep: number
  speech: number
  brightness: number
}

export type PlayOptions = {
  stroke?: StrokeMix
  spread?: number
  ignoreCooldown?: boolean
  direction?: number
  force?: number
  distance?: number
  delay?: number
  speed?: number
}

export type AudioVoiceHandle = {
  stop(fade?: number): void
}

const SILENT_VOICE: AudioVoiceHandle = { stop() {} }
// The project's level of each sound by its registry key (the "cue-levels" part of the working document): every play
// path multiplies it in, so a level set in the Studio is heard wherever the sound plays. 1 when unset.
let projectLevels: Readonly<Record<string, number>> = {}
const levelled = new Set<{ key: string; gain: GainNode }>()
export function setProjectLevels(levels: Readonly<Record<string, number>>) {
  projectLevels = { ...levels }
  for (const l of levelled) l.gain.gain.value = levelOf(l.key)
}
/** The project's level of a sound (registry key), 1 when unset or for no key. */
export function levelOf(key: string | undefined): number {
  return key === undefined ? 1 : projectLevels[key] ?? 1
}

export type AudioMixState = {
  master: number
  sfx: number
  /** Spoken lines (U3.6). A mix saved before it had one takes the level its lines played at, the effects'. */
  voice: number
  /** The clips' and the cast rooms' soundtracks (U3.6); taken from the effects' level the same way. */
  music: number
  muted: boolean
}

export type AudioEngineStatus = {
  mode: 'Hybrid' | 'Procedural'
  slotCount: number
  warmed: boolean
  /** Time the synthesis took, ms (in the worker unless it could not start). 0 until warmed. */
  synthMs: number
}

type ActiveVoice = {
  src: AudioBufferSourceNode
  amp: GainNode
  stopped: boolean
}

// How much of each sound goes to the shared reverb (the arena's stone court): a row's `reverb` indexes these
// (content/audio/registry.ts). UI sounds stay dry; big hits get the most air.
const REVERB_SENDS = [0, 0.1, 0.2, 0.34] as const
const REVERB_RETURN = 0.9

export class CombatAudioEngine {
  private ctx: AudioContext | null = null
  private filter: BiquadFilterNode | null = null
  private masterGain: GainNode | null = null
  private sfxBus: GainNode | null = null
  private detailBus: GainNode | null = null
  /** The member of each pool played last. */
  private poolIndex = new Map<string, number>()
  private loopBus: GainNode | null = null
  private voiceBus: GainNode | null = null
  private musicBus: GainNode | null = null
  private reverb: ConvolverNode | null = null
  private sends: GainNode[] = []

  private live = false
  /** Held silent for a while by somebody else than the user, whose own setting stays as it is. */
  private hushed = false
  /** A film takes the sounds (listen). */
  private listening = false
  private glue: AudioNode | null = null
  private loads = new Set<Promise<unknown>>()
  private tracks = new Map<HTMLMediaElement, { own: AudioNode; out: AudioNode }>()
  private hybrid = false
  private warmed = false
  private warming: Promise<void> | null = null
  private synthMs = 0
  private mix: AudioMixState = { master: 0.85, sfx: 0.92, voice: 0.92, music: 0.92, muted: false }
  private listeners = new Set<(state: AudioMixState, status: AudioEngineStatus) => void>()

  private procBuffers = new Map<string, AudioBuffer[]>()
  private extraBuffers = new Map<string, AudioBuffer>()

  private activeVoices = new Map<string, ActiveVoice[]>()
  private lastVariant = new Map<string, number>()
  private lastTriggerMs = new Map<string, number>()

  constructor() {
    this.loadPersistedMix()
  }

  private loadPersistedMix() {
    if (typeof localStorage === 'undefined') return
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Partial<AudioMixState>
      if (typeof parsed.master === 'number') this.mix.master = Math.max(0, Math.min(1, parsed.master))
      if (typeof parsed.sfx === 'number') this.mix.sfx = this.mix.voice = this.mix.music = Math.max(0, Math.min(1, parsed.sfx))
      if (typeof parsed.voice === 'number') this.mix.voice = Math.max(0, Math.min(1, parsed.voice))
      if (typeof parsed.music === 'number') this.mix.music = Math.max(0, Math.min(1, parsed.music))
      if (typeof parsed.muted === 'boolean') this.mix.muted = parsed.muted
    } catch {
      // Ignore private-browsing storage errors.
    }
  }

  private persistMix() {
    if (typeof localStorage === 'undefined') return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.mix))
    } catch {
      // Ignore storage quota errors.
    }
  }

  private notify() {
    const state = this.getMixState()
    const status = this.getStatus()
    for (const fn of this.listeners) fn(state, status)
  }

  subscribe(fn: (state: AudioMixState, status: AudioEngineStatus) => void) {
    this.listeners.add(fn)
    fn(this.getMixState(), this.getStatus())
    return () => this.listeners.delete(fn)
  }

  prepare(): AudioContext {
    if (this.ctx) return this.ctx
    const c = new AudioContext()
    const masterGain = c.createGain()
    masterGain.gain.value = this.silent ? 0 : this.mix.master * MASTER_HEADROOM
    masterGain.connect(c.destination)

    const glue = c.createDynamicsCompressor()
    glue.threshold.value = -12
    glue.knee.value = 8
    glue.ratio.value = 4.2
    glue.attack.value = 0.003
    glue.release.value = 0.18
    glue.connect(masterGain)
    this.glue = glue

    const filter = c.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = FILTER_OPEN
    filter.Q.value = 0.7
    filter.connect(glue)

    const sfxBus = c.createGain()
    sfxBus.gain.value = this.mix.sfx
    sfxBus.connect(filter)

    const loopBus = c.createGain()
    loopBus.gain.value = this.mix.sfx
    const detailBus = c.createGain()
    loopBus.connect(filter)
    const voiceBus = c.createGain()
    voiceBus.gain.value = this.mix.voice
    voiceBus.connect(filter)
    const musicBus = c.createGain()
    musicBus.gain.value = this.mix.music
    musicBus.connect(filter)
    this.voiceBus = voiceBus
    this.musicBus = musicBus
    this.detailBus = detailBus

    // One reverb for every effect: voices feed it through a few fixed send
    // levels, and it returns into the SFX bus so the SFX slider scales it too.
    const reverb = c.createConvolver()
    const wet = c.createGain()
    wet.gain.value = REVERB_RETURN
    reverb.connect(wet).connect(detailBus)
    detailBus.connect(sfxBus)
    this.sends = REVERB_SENDS.map((level) => {
      const g = c.createGain()
      g.gain.value = level
      g.connect(reverb)
      return g
    })
    this.reverb = reverb

    this.ctx = c
    this.masterGain = masterGain
    this.filter = filter
    this.sfxBus = sfxBus
    this.loopBus = loopBus
    return c
  }

  context(): AudioContext {
    return this.prepare()
  }

  /** Route synchronized Studio soundtracks through the music and master controls, at the project's level of
   *  the track it plays (a registry key). Returns the setter for an element that changes track. */
  attachStudioAudio(element: HTMLMediaElement, sound?: string): (sound: string) => void {
    const context = this.prepare()
    const own = context.createMediaElementSource(element), out = context.createGain()
    own.connect(out)
    this.tracks.set(element, { own, out })
    return this.levelled(out, sound)
  }

  /** A room's own soundtrack node, into the music bus (the cast rooms' synthesized tracks have no registry row yet). */
  connectSoundtrack(node: AudioNode) {
    this.prepare()
    node.connect(this.musicBus!)
  }

  /** node -> the project's level of `sound` -> the music bus. */
  private levelled(node: AudioNode, sound?: string) {
    const entry = { key: sound ?? '', gain: this.ctx!.createGain() }
    entry.gain.gain.value = levelOf(sound)
    node.connect(entry.gain).connect(this.musicBus!)
    levelled.add(entry)
    return (key: string) => {
      entry.key = key
      entry.gain.gain.value = levelOf(key)
    }
  }

  /** Nothing sounds: the user's own setting, or hush(). While a film listens everything does, for it alone. */
  get isMuted(): boolean {
    return !this.listening && (this.mix.muted || this.hushed)
  }
  /** Nothing comes from the speakers. */
  private get silent(): boolean {
    return this.isMuted || this.listening
  }

  /** What a clip sounds with is being loaded: a film waits for it (`listen`). */
  loading(load: Promise<unknown>) {
    const done = () => this.loads.delete(load)
    this.loads.add(load)
    load.then(done, done)
  }

  /** AudioCapability.listen: the sounds of a film. */
  async listen(): Promise<Listening> {
    const c = this.prepare()
    this.unlock()
    await soon(c.resume(), 3000)
    await this.warm()
    const mix = c.createGain()
    mix.gain.value = MASTER_HEADROOM
    this.glue!.connect(mix)
    this.listening = true
    this.applyBusGains()
    const stands = new Map<HTMLMediaElement, ReturnType<typeof sampled>>()
    return {
      mix,
      ready: async () => {
        for (const [element, { own, out }] of this.tracks) if (!stands.has(element)) stands.set(element, sampled(element, own, out))
        await Promise.all([...this.loads, ...[...stands.values()].map((stand) => stand.load())].map((load) => soon(load, 15_000).catch(() => {})))
      },
      end: () => {
        stands.forEach((stand) => stand.end())
        this.listening = false
        this.applyBusGains()
        this.glue!.disconnect(mix)
      },
    }
  }

  /** Silent while an agent uses the Studio (AudioCapability.hush): the setting, its button and what is stored stay. */
  hush(on: boolean) {
    this.hushed = on
    this.applyBusGains()
  }

  getMixState(): AudioMixState {
    return { ...this.mix }
  }

  getStatus(): AudioEngineStatus {
    return {
      mode: this.hybrid ? 'Hybrid' : 'Procedural',
      slotCount: ALL_COMBAT_AUDIO_SLOTS.length,
      warmed: this.warmed,
      synthMs: this.synthMs,
    }
  }

  private applyBusGains() {
    if (!this.ctx || !this.masterGain || !this.sfxBus || !this.loopBus) return
    const t = this.ctx.currentTime
    this.masterGain.gain.setTargetAtTime(this.silent ? 0 : this.mix.master * MASTER_HEADROOM, t, 0.02)
    this.sfxBus.gain.setTargetAtTime(this.mix.sfx, t, 0.025)
    this.loopBus.gain.setTargetAtTime(this.mix.sfx, t, 0.025)
    this.voiceBus?.gain.setTargetAtTime(this.mix.voice, t, 0.025)
    this.musicBus?.gain.setTargetAtTime(this.mix.music, t, 0.025)
  }

  /** Set a level. Muted stays muted (U3.6): only setMuted() and toggleMute() bring the sound back. */
  setVolume(bus: 'master' | 'sfx' | 'voice' | 'music', value: number) {
    this.mix[bus] = Math.max(0, Math.min(1, value))
    this.applyBusGains()
    this.persistMix()
    this.notify()
  }

  setMuted(muted: boolean) {
    this.mix.muted = muted
    this.applyBusGains()
    this.persistMix()
    this.notify()
  }

  toggleMute(): boolean {
    this.unlock()
    this.setMuted(!this.mix.muted)
    return this.mix.muted
  }

  unlock() {
    const c = this.prepare()
    this.live = true
    if (c.state === 'suspended') void c.resume()
  }

  warm(): Promise<void> {
    return (this.warming ??= this.bake())
  }

  private async bake(): Promise<void> {
    this.prepare()
    const bank = await loadBank()
    await this.synthesize(bank)
    this.hybrid = !!bank
    this.warmed = true
    this.notify()
  }

  private toBuffer(p: Pcm): AudioBuffer {
    const buf = this.ctx!.createBuffer(2, p.l.length, p.sr)
    buf.getChannelData(0).set(p.l)
    buf.getChannelData(1).set(p.r)
    return buf
  }

  private accept(m: SynthMsg) {
    if (m.kind === 'sfx') this.procBuffers.set(m.id, m.variants.map((p) => this.toBuffer(p)))
    else if (m.kind === 'extra') this.extraBuffers.set(m.id, this.toBuffer(m.pcm))
    else if (m.kind === 'ir') this.reverb!.buffer = this.toBuffer(m.pcm)
    else this.synthMs = Math.round(m.ms)
  }

  /** Run the synthesis in a worker; if a worker cannot be started, do it here in small slices. */
  private synthesize(bank: Bank): Promise<void> {
    const sampleRate = this.ctx!.sampleRate
    return new Promise((resolve) => {
      let settled = false
      const inline = async () => {
        if (settled) return
        settled = true
        for (const m of synthJobs(sampleRate, Date.now, bank)) {
          this.accept(m)
          await new Promise((r) => setTimeout(r, 0))
        }
        resolve()
      }
      try {
        const worker = new Worker(new URL('./sfxSynth.worker.ts', import.meta.url), { type: 'module' })
        worker.onmessage = (e: MessageEvent<SynthMsg>) => {
          if (settled) return
          this.accept(e.data)
          if (e.data.kind === 'done') {
            settled = true
            worker.terminate()
            resolve()
          }
        }
        worker.onerror = () => {
          worker.terminate()
          void inline()
        }
        worker.postMessage({ sampleRate, bank })
      } catch {
        void inline()
      }
    })
  }

  private pickBuffer(slot: SfxSlot): AudioBuffer | null {
    const pool = this.procBuffers.get(slot)
    if (!pool || !pool.length) return null
    if (pool.length === 1) return pool[0]
    // Never the same variation twice in a row
    let v = Math.floor(Math.random() * (pool.length - 1))
    const prev = this.lastVariant.get(slot) ?? -1
    if (prev < 0) v = Math.floor(Math.random() * pool.length)
    else if (v >= prev) v++
    v %= pool.length
    this.lastVariant.set(slot, v)
    return pool[v]
  }

  /** Play any typed combat SFX slot with anti-fatigue pitch/gain spread, cooldown and voice cap. */
  play(slot: SfxSlot, rate = 1, gain = 1, opts: PlayOptions = {}): AudioVoiceHandle {
    gain *= levelOf(slot)
    if (gain === 0) return SILENT_VOICE
    const spec: AudioSlotSpec | undefined = COMBAT_AUDIO_SLOTS[slot]
    if (!spec || !this.live || this.isMuted || !this.ctx || !this.sfxBus) return SILENT_VOICE

    const nowMs = performance.now()
    if (!opts?.ignoreCooldown && spec.cooldownMs > 0) {
      const prevMs = this.lastTriggerMs.get(slot) ?? -1e9
      if (nowMs - prevMs < spec.cooldownMs) return SILENT_VOICE
    }
    const buf = this.pickBuffer(slot)
    if (!buf) return SILENT_VOICE

    this.lastTriggerMs.set(slot, nowMs)
    const pitchSpread = opts?.spread ?? spec.pitchSpread
    const finalRate = Math.max(
      0.25,
      Math.min(4, rate * (opts.speed ?? 1) * (1 + (Math.random() * 2 - 1) * pitchSpread)),
    )
    const finalGain = Math.max(
      0.001,
      gain * spec.gain * (opts.force ?? 1) * (1 + (Math.random() * 2 - 1) * spec.gainSpread),
    )

    // Only duck diffuse tails and secondary voices. Never compress an
    // incoming warning, the direct attack, or a line of dialogue here.
    if (spec.duckDb && this.detailBus) {
      const t = this.ctx.currentTime
      const wet = this.detailBus.gain
      wet.cancelScheduledValues(t)
      wet.setTargetAtTime(10 ** (Math.max(-4, spec.duckDb) / 20), t, .009)
      wet.setTargetAtTime(1, t + .085, (spec.duckReleaseSec ?? .3) / 3)
    }
    const far = Math.min(1, Math.max(0, ((opts.distance ?? 2) - 2) / 9))
    const send = spec.reverb
    return this.scheduleVoice(slot, buf, finalRate, finalGain * (1 - .34 * far), spec.maxVoices,
      spec.bus, far > .55 && send === 1 ? 2 : send, 0,
      this.ctx.currentTime + (opts.delay ?? 0), opts.direction, far, opts.stroke)
  }

  /** An extra sound by its registry key; a pool's name ("step") plays its members in turn. The row sets its bus, send,
   *  voice cap and pitch spread; the project's level is the asked name's. */
  playExtra(name: ExtraSound, rate = 1, gain = 1): AudioVoiceHandle {
    gain *= levelOf(name)
    if (!this.live || this.isMuted || !this.ctx || gain === 0) return SILENT_VOICE
    // A pool skips ahead one to three members each time, never repeating the last.
    const pool = POOLS[name]
    let pick: string = name
    if (pool) {
      const i = ((this.poolIndex.get(name) ?? -1) + 1 + Math.floor(Math.random() * 3)) % pool.length
      this.poolIndex.set(name, i)
      pick = pool[i]
    }
    const buf = this.extraBuffers.get(pick) ?? this.extraBuffers.get(name)
    const row = rowOf(name) as ExtraRow | undefined
    if (!buf || !row) return SILENT_VOICE
    return this.scheduleVoice('extra:' + name, buf, rate * (1 + (Math.random() * 2 - 1) * row.spread),
      gain, row.maxVoices, row.bus, row.reverb)
  }

  /** A rendered buffer (a clip's cue, the library's take). `sound`, its registry or cue key, brings the project's level
   *  and, for a registry row, its reverb send (1 otherwise). */
  playBuffer(buffer: AudioBuffer, rate = 1, gain = 1, maxVoices = 4, tag = 'ext', when = 0, stroke?: StrokeMix, sound?: string): AudioVoiceHandle {
    gain *= levelOf(sound)
    if (!this.live || this.isMuted || !this.ctx || gain === 0) return SILENT_VOICE
    const row = sound === undefined ? undefined : rowOf(sound)
    return this.scheduleVoice('buf:' + tag, buffer, rate, gain, maxVoices, 'sfx', row?.reverb ?? 1, 0, when, undefined, 0, stroke)
  }

  /** A take laid on a frame of a clip: with the bus and the reverb a fight has it on, at the project's level of it. */
  playOnFrame(buffer: AudioBuffer, gain: number, when: number, sound: string): AudioVoiceHandle {
    gain *= levelOf(sound)
    if (!this.live || this.isMuted || !this.ctx || gain === 0) return SILENT_VOICE
    const row = rowOf(sound)
    return this.scheduleVoice('buf:placed', buffer, 1, gain, 24, !row ? 'sfx' : row.source !== 'recorded' ? row.bus : row.kind === 'line' ? 'voice' : 'sfx', row?.reverb ?? 1, 0, when)
  }

  /** Dry dialogue follows the voice and master controls, with its own single voice; `sound` is the line's registry key. */
  playDialogue(buffer: AudioBuffer, gain: number, offset: number, sound?: string): AudioVoiceHandle {
    gain *= levelOf(sound)
    if (!this.live || this.isMuted || !this.ctx || offset >= buffer.duration || gain === 0) return SILENT_VOICE
    return this.scheduleVoice('dialogue', buffer, 1, gain, 1, 'voice', rowOf(sound ?? '')?.reverb ?? 0, offset)
  }

  private scheduleVoice(
    key: string,
    buffer: AudioBuffer,
    rate: number,
    gain: number,
    maxVoices: number,
    bus: 'sfx' | 'loop' | 'detail' | 'voice',
    send: 0 | 1 | 2 | 3 = 0,
    offset = 0,
    when = 0,
    direction?: number,
    far = 0,
    stroke?: StrokeMix,
  ): AudioVoiceHandle {
    const c = this.ctx!
    const dest = bus === 'detail' ? this.detailBus! : bus === 'loop' ? this.loopBus! : bus === 'voice' ? this.voiceBus! : this.sfxBus!
    let list = this.activeVoices.get(key)
    if (!list) {
      list = []
      this.activeVoices.set(key, list)
    }
    // Voice stealing: cleanly fade out oldest active voice when channel cap is reached.
    while (list.length >= maxVoices) {
      const oldest = list.shift()!
      if (!oldest.stopped) {
        oldest.stopped = true
        const t = c.currentTime
        oldest.amp.gain.cancelScheduledValues(t)
        oldest.amp.gain.setValueAtTime(oldest.amp.gain.value, t)
        oldest.amp.gain.linearRampToValueAtTime(0.0001, t + 0.018)
        try {
          oldest.src.stop(t + 0.022)
        } catch {
          // Ignore already stopped.
        }
      }
    }

    const src = c.createBufferSource()
    const amp = c.createGain()
    src.buffer = buffer
    src.playbackRate.value = rate
    amp.gain.value = gain
    let output: AudioNode = src
    if (direction !== undefined && direction <= 0) {
      if (direction < 0) {
        const split = c.createChannelSplitter(2)
        const swap = c.createChannelMerger(2)
        output.connect(split)
        split.connect(swap, 0, 1)
        split.connect(swap, 1, 0)
        output = swap
      } else {
        const centre = c.createGain()
        centre.channelCount = 1
        centre.channelCountMode = 'explicit'
        output = output.connect(centre)
      }
    }
    if (far > .08) {
      const distanceFilter = c.createBiquadFilter()
      distanceFilter.frequency.value = 17800 - 10200 * far
      distanceFilter.Q.value = -.5
      output = output.connect(distanceFilter)
    }
    if (stroke) {
      const t = Math.max(c.currentTime, when)
      const pan = c.createStereoPanner()
      pan.pan.setValueAtTime(stroke.from, t)
      pan.pan.linearRampToValueAtTime(stroke.to, t + stroke.sweep)
      output = output.connect(pan)
      if (stroke.brightness) {
        const edge = c.createBiquadFilter()
        edge.type = 'highshelf'
        edge.frequency.value = 3200
        edge.gain.value = stroke.brightness
        output = output.connect(edge)
      }
      if (stroke.speech > .04) {
        // Keep the transient. Separate from amp so cancellation and voice
        // stealing can still fade immediately during the duck envelope.
        const tail = c.createGain()
        tail.gain.setValueAtTime(1, t + .016)
        tail.gain.linearRampToValueAtTime(10 ** (-2.5 / 20), t + .038)
        tail.gain.setTargetAtTime(1, t + stroke.speech, .038)
        output = output.connect(tail)
      }
    }
    output.connect(amp).connect(dest)
    if (send) amp.connect(this.sends[send])

    const voice: ActiveVoice = { src, amp, stopped: false }
    list.push(voice)
    src.onended = () => {
      voice.stopped = true
      const idx = list!.indexOf(voice)
      if (idx !== -1) list!.splice(idx, 1)
    }
    src.start(when, offset)

    return {
      stop(fade = 0.04) {
        if (voice.stopped) return
        voice.stopped = true
        const t = c.currentTime
        if (when > t) {
          src.stop(t)
          return
        }
        amp.gain.cancelScheduledValues(t)
        amp.gain.setValueAtTime(amp.gain.value, t)
        amp.gain.linearRampToValueAtTime(0.0001, t + fade)
        try {
          src.stop(t + fade + 0.01)
        } catch {
          // Ignore already stopped.
        }
      },
    }
  }

  /** Muffle the shared master bus during Perfect Dodge / Concerto time-dilation. */
  dilate(seconds: number) {
    if (!this.live || !this.ctx || !this.filter) return
    const t = this.ctx.currentTime
    const f = this.filter.frequency
    const q = this.filter.Q
    f.cancelScheduledValues(t)
    q.cancelScheduledValues(t)
    f.setValueAtTime(Math.max(600, f.value), t)
    f.exponentialRampToValueAtTime(560, t + 0.07)
    f.setValueAtTime(560, t + seconds)
    f.exponentialRampToValueAtTime(FILTER_OPEN, t + seconds + 0.42)
    q.setValueAtTime(q.value, t)
    q.linearRampToValueAtTime(5.5, t + 0.07)
    q.setValueAtTime(5.5, t + seconds)
    q.linearRampToValueAtTime(0.7, t + seconds + 0.3)
  }

  /** The pre-baked procedural buffer of a slot (tests/sound-registry.mjs measures the effects through it). */
  getRenderBuffer(key: string): AudioBuffer | undefined {
    if (key in COMBAT_AUDIO_SLOTS) {
      return this.procBuffers.get(key)?.[0]
    }
    const base = key.replace(/\d$/, '')
    const idx = /\d$/.test(key) ? Number(key.slice(-1)) : 0
    if (base in COMBAT_AUDIO_SLOTS) {
      const list = this.procBuffers.get(base)
      return list?.[idx % (list.length || 1)]
    }
    return this.extraBuffers.get(base)
  }
}

export const combatAudio = new CombatAudioEngine()
