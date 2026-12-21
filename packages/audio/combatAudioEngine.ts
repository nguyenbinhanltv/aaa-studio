// Combat audio engine.
//
// Recorded Foley and synthesized layers share one voice. Dialogue stays independent.
import { loadBank, type Bank } from './recordings'
import {
  ALL_COMBAT_AUDIO_SLOTS,
  COMBAT_AUDIO_SLOTS,
  type AudioSlotSpec,
  type SfxSlot,
} from '../../projects/studio-demo/content/audio/combatAudioSlots'
import { STEPS, synthJobs, type SynthMsg } from '../../projects/studio-demo/content/audio/sfxSynth'
import type { Pcm } from './dsp'


const MASTER_HEADROOM = 0.42
const FILTER_OPEN = 19000
const STORAGE_KEY = 'vesper_audio_mix_v1'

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
let projectLevels: Readonly<Record<string, number>> = {}
export function setProjectLevels(levels: Readonly<Record<string, number>>) {
  projectLevels = { ...levels }
}

export type AudioMixState = {
  master: number
  sfx: number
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

// How much of each sound goes to the shared reverb (the arena's stone court):
// index into REVERB_SENDS. UI sounds stay dry; big hits and the guqin get the most air.
const REVERB_SENDS = [0, 0.1, 0.2, 0.34] as const
const REVERB_RETURN = 0.9
const REVERB: Record<SfxSlot, 0 | 1 | 2 | 3> = {
  sfx_dodge_whoosh: 1,
  sfx_perfect_dodge_slowmo: 3,
  sfx_parry_clang: 3,
  sfx_hit_light: 1,
  sfx_hit_heavy: 2,
  sfx_hit_crit_spark: 2,
  sfx_stagger_break: 3,
  sfx_player_hurt: 1,
  sfx_quick_swap_burst: 2,
  sfx_qing_sheathe_draw: 2,
  sfx_qing_guqin_pluck_single: 3,
  sfx_qing_guqin_chord_gliss: 3,
  sfx_qing_aero_slash: 2,
  sfx_qing_sword_flight_wind: 0,
  sfx_qing_flying_sword_volley: 2,
  sfx_qing_heavens_reckoning: 3,
  sfx_qing_liberation_burst: 3,
  sfx_boss_telegraph_parry: 2,
  sfx_boss_telegraph_dodge: 1,
  sfx_boss_claw_dash: 2,
  sfx_boss_colossal_roar: 3,
  sfx_boss_vortex_monolith: 2,
  sfx_boss_cataclysm_slam: 3,
  sfx_env_tile_shift: 2,
  sfx_env_grapple_hook: 1,
  sfx_ui_click_confirm: 0,
  sfx_ui_skill_ready: 0,
}

export class CombatAudioEngine {
  private ctx: AudioContext | null = null
  private filter: BiquadFilterNode | null = null
  private masterGain: GainNode | null = null
  private sfxBus: GainNode | null = null
  private detailBus: GainNode | null = null
  private stepIndex = -1
  private loopBus: GainNode | null = null
  private reverb: ConvolverNode | null = null
  private sends: GainNode[] = []

  private live = false
  private hybrid = false
  private warmed = false
  private warming: Promise<void> | null = null
  private synthMs = 0
  private mix: AudioMixState = { master: 0.85, sfx: 0.92, muted: false }
  private listeners = new Set<(state: AudioMixState, status: AudioEngineStatus) => void>()

  private procBuffers = new Map<string, AudioBuffer[]>()
  private extraBuffers = new Map<string, AudioBuffer>()

  private flightWindSrc: AudioBufferSourceNode | null = null
  private flightWindGain: GainNode | null = null
  private flightWindFilter: BiquadFilterNode | null = null
  private flightWindLevel = 0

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
      if (typeof parsed.sfx === 'number') this.mix.sfx = Math.max(0, Math.min(1, parsed.sfx))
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
    masterGain.gain.value = this.mix.muted ? 0 : this.mix.master * MASTER_HEADROOM
    masterGain.connect(c.destination)

    const glue = c.createDynamicsCompressor()
    glue.threshold.value = -12
    glue.knee.value = 8
    glue.ratio.value = 4.2
    glue.attack.value = 0.003
    glue.release.value = 0.18
    glue.connect(masterGain)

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

  /** Route synchronized Studio soundtracks through the existing SFX and master controls. */
  attachStudioAudio(element: HTMLMediaElement) {
    const context = this.prepare()
    context.createMediaElementSource(element).connect(this.sfxBus!)
  }

  connectStudioSfx(node: AudioNode) {
    this.prepare()
    node.connect(this.sfxBus!)
  }

  get isMuted(): boolean {
    return this.mix.muted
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
    this.masterGain.gain.setTargetAtTime(this.mix.muted ? 0 : this.mix.master * MASTER_HEADROOM, t, 0.02)
    this.sfxBus.gain.setTargetAtTime(this.mix.sfx, t, 0.025)
    this.loopBus.gain.setTargetAtTime(this.mix.sfx, t, 0.025)
  }

  setVolume(bus: 'master' | 'sfx', value: number) {
    this.mix[bus] = Math.max(0, Math.min(1, value))
    if (bus === 'master' && this.mix.master > 0 && this.mix.muted) this.mix.muted = false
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
    gain *= projectLevels[slot] ?? 1
    if (gain === 0) return SILENT_VOICE
    const spec: AudioSlotSpec | undefined = COMBAT_AUDIO_SLOTS[slot]
    if (!spec || !this.live || this.mix.muted || !this.ctx || !this.sfxBus) return SILENT_VOICE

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
    const send = REVERB[slot]
    const detail = slot === 'sfx_hit_crit_spark' || slot === 'sfx_env_tile_shift' || slot === 'sfx_qing_flying_sword_volley'
    return this.scheduleVoice(slot, buf, finalRate, finalGain * (1 - .34 * far), spec.maxVoices,
      detail ? 'detail' : spec.bus, far > .55 && send === 1 ? 2 : send, 0,
      this.ctx.currentTime + (opts.delay ?? 0), opts.direction, far, opts.stroke)
  }

  playExtra(name: 'step' | 'rise' | 'land' | 'skid', rate = 1, gain = 1): AudioVoiceHandle {
    if (!this.live || this.mix.muted || !this.ctx) return SILENT_VOICE
    if (name === 'step') this.stepIndex = (this.stepIndex + 1 + Math.floor(Math.random() * 3)) % STEPS.length
    const buf = name === 'step'
      ? this.extraBuffers.get(STEPS[this.stepIndex]) ?? this.extraBuffers.get('step')
      : this.extraBuffers.get(name)
    if (!buf) return SILENT_VOICE
    const spread = name === 'step' ? .045 : 0
    return this.scheduleVoice('extra:' + name, buf, rate * (1 + (Math.random() * 2 - 1) * spread),
      gain, name === 'step' ? 3 : 2, name === 'rise' ? 'sfx' : 'detail', 1)
  }

  playBuffer(buffer: AudioBuffer, rate = 1, gain = 1, maxVoices = 4, tag = 'ext', when = 0, stroke?: StrokeMix): AudioVoiceHandle {
    if (!this.live || this.mix.muted || !this.ctx) return SILENT_VOICE
    return this.scheduleVoice('buf:' + tag, buffer, rate, gain, maxVoices, 'sfx', 1, 0, when, undefined, 0, stroke)
  }

  /** Dry dialogue follows the SFX and master controls, with its own single voice. */
  playDialogue(buffer: AudioBuffer, gain: number, offset: number): AudioVoiceHandle {
    if (!this.live || this.mix.muted || !this.ctx || offset >= buffer.duration) return SILENT_VOICE
    return this.scheduleVoice('dialogue', buffer, 1, gain, 1, 'sfx', 0, offset)
  }

  private scheduleVoice(
    key: string,
    buffer: AudioBuffer,
    rate: number,
    gain: number,
    maxVoices: number,
    bus: 'sfx' | 'loop' | 'detail',
    send: 0 | 1 | 2 | 3 = 0,
    offset = 0,
    when = 0,
    direction?: number,
    far = 0,
    stroke?: StrokeMix,
  ): AudioVoiceHandle {
    const c = this.ctx!
    const dest = bus === 'detail' ? this.detailBus! : bus === 'loop' ? this.loopBus! : this.sfxBus!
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

  /** Continuous modulated wind loop for Qingxiao's Sword Flight & Sword Glide (zero per-frame allocations). */
  setFlightWind(active: boolean, glideIntensity = 0) {
    if (!this.live || !this.ctx || !this.loopBus || !this.warmed) return
    const target = active ? Math.min(1, 0.34 + glideIntensity * 0.66) : 0
    if (target <= 0.005 && this.flightWindLevel <= 0.005) return

    if (!this.flightWindSrc && target > 0.005) {
      const buf = this.procBuffers.get('sfx_qing_sword_flight_wind')?.[0]
      if (!buf) return
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      const flt = this.ctx.createBiquadFilter()
      flt.type = 'bandpass'
      flt.frequency.value = 640
      flt.Q.value = 0.75
      const g = this.ctx.createGain()
      g.gain.value = 0
      src.connect(flt).connect(g).connect(this.loopBus)
      src.start()
      this.flightWindSrc = src
      this.flightWindFilter = flt
      this.flightWindGain = g
    }

    if (this.flightWindGain && this.flightWindFilter && this.flightWindSrc) {
      const t = this.ctx.currentTime
      const specGain = COMBAT_AUDIO_SLOTS.sfx_qing_sword_flight_wind.gain
      this.flightWindLevel = target
      this.flightWindGain.gain.setTargetAtTime(target * specGain, t, active ? 0.08 : 0.14)
      this.flightWindFilter.frequency.setTargetAtTime(520 + glideIntensity * 1450, t, 0.08)
      this.flightWindSrc.playbackRate.setTargetAtTime(0.90 + glideIntensity * 0.38, t, 0.08)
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

  /** The pre-baked procedural buffer of a slot (tests/team.mjs measures the effects through it). */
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
