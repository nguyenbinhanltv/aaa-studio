// Combat audio engine.
//
// Sound effects: always synthesized (sfxSynth.ts, in a worker while the game
// loads). No sound-effect file is ever fetched.
// Music: the files in public/assets/bgm, one per BGM slot. A slot with no file
// falls back to a small synthesized loop.
import { AVAILABLE_AUDIO_FILES } from 'virtual:combat-audio-files'
import {
  ALL_COMBAT_AUDIO_SLOTS,
  BGM_SLOTS,
  COMBAT_AUDIO_SLOTS,
  type AudioSlotSpec,
  type BgmSlot,
  type SfxSlot,
} from './combatAudioSlots'
import { synthBgm, synthJobs, type SynthMsg } from './sfxSynth'
import type { Pcm } from './dsp'


const MASTER_HEADROOM = 0.42
const FILTER_OPEN = 19000
const STORAGE_KEY = 'vesper_audio_mix_v1'

export type AudioVoiceHandle = {
  stop(fade?: number): void
}

const SILENT_VOICE: AudioVoiceHandle = { stop() {} }

export type AudioMixState = {
  master: number
  bgm: number
  sfx: number
  muted: boolean
}

export type AudioEngineStatus = {
  /** Sound effects are always synthesized. 'Procedural + BGM' = music files from public/assets/bgm are playing. */
  mode: 'Procedural' | 'Procedural + BGM'
  activeBgm: BgmSlot | 'none'
  localFileCount: number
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
  sfx_rin_slash_light: 1,
  sfx_rin_slash_heavy: 2,
  sfx_rin_rift_dash: 2,
  sfx_rin_sword_shadow_summon: 3,
  sfx_rin_plunge_recall: 3,
  sfx_rin_manifest_transform: 3,
  sfx_rin_greatsword_cleave: 2,
  sfx_rin_tidal_vortex: 2,
  sfx_rin_sky_cleave_finisher: 3,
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
  sfx_cutscene_whoosh: 2,
}

function choosePreferredUrls(urls: string[]): string[] {
  if (!urls.length) return []
  const probe = typeof document !== 'undefined' ? document.createElement('audio') : null
  const rank = (url: string) => {
    const lower = url.toLowerCase()
    if (lower.endsWith('.ogg')) return probe?.canPlayType('audio/ogg; codecs="vorbis"') ? 0 : 3
    if (lower.endsWith('.mp3')) return probe?.canPlayType('audio/mpeg') ? 1 : 4
    if (lower.endsWith('.wav')) return 2
    return 5
  }
  // Deduplicate identical variation stems across extensions, keeping the highest-ranked browser format.
  const byStem = new Map<string, string>()
  for (const url of urls) {
    const stem = url.replace(/\.[^.]+$/, '')
    const prev = byStem.get(stem)
    if (!prev || rank(url) < rank(prev)) byStem.set(stem, url)
  }
  return [...byStem.values()]
}

export class CombatAudioEngine {
  private ctx: AudioContext | null = null
  private filter: BiquadFilterNode | null = null
  private glue: DynamicsCompressorNode | null = null
  private masterGain: GainNode | null = null
  private bgmBus: GainNode | null = null
  private bgmDuck: GainNode | null = null
  private sfxBus: GainNode | null = null
  private loopBus: GainNode | null = null
  private reverb: ConvolverNode | null = null
  private sends: GainNode[] = []

  private live = false
  private warmed = false
  private warming: Promise<void> | null = null
  private synthMs = 0
  private mix: AudioMixState = { master: 0.85, bgm: 0.72, sfx: 0.92, muted: false }
  private listeners = new Set<(state: AudioMixState, status: AudioEngineStatus) => void>()

  private procBuffers = new Map<string, AudioBuffer[]>()
  private localBuffers = new Map<string, AudioBuffer[]>()
  private extraBuffers = new Map<string, AudioBuffer>()
  private localLoadStarted = false
  private localFileCount = 0

  private bgmGains = new Map<BgmSlot, GainNode>()
  private bgmSources = new Map<BgmSlot, AudioBufferSourceNode>()
  private bgmStarted = false
  private activeBgm: BgmSlot | 'none' = 'none'

  private flightWindSrc: AudioBufferSourceNode | null = null
  private flightWindGain: GainNode | null = null
  private flightWindFilter: BiquadFilterNode | null = null
  private flightWindLevel = 0

  private activeVoices = new Map<string, ActiveVoice[]>()
  private lastVariant = new Map<string, number>()
  private lastTriggerMs = new Map<string, number>()
  private duckReleaseAt = 0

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
      if (typeof parsed.bgm === 'number') this.mix.bgm = Math.max(0, Math.min(1, parsed.bgm))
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

    const bgmBus = c.createGain()
    bgmBus.gain.value = this.mix.bgm
    const bgmDuck = c.createGain()
    bgmDuck.gain.value = 1
    bgmDuck.connect(bgmBus).connect(filter)

    const sfxBus = c.createGain()
    sfxBus.gain.value = this.mix.sfx
    sfxBus.connect(filter)

    const loopBus = c.createGain()
    loopBus.gain.value = this.mix.sfx
    loopBus.connect(filter)

    // One reverb for every effect: voices feed it through a few fixed send
    // levels, and it returns into the SFX bus so the SFX slider scales it too.
    const reverb = c.createConvolver()
    const wet = c.createGain()
    wet.gain.value = REVERB_RETURN
    reverb.connect(wet).connect(sfxBus)
    this.sends = REVERB_SENDS.map((level) => {
      const g = c.createGain()
      g.gain.value = level
      g.connect(reverb)
      return g
    })
    this.reverb = reverb

    this.ctx = c
    this.masterGain = masterGain
    this.glue = glue
    this.filter = filter
    this.bgmBus = bgmBus
    this.bgmDuck = bgmDuck
    this.sfxBus = sfxBus
    this.loopBus = loopBus
    return c
  }

  context(): AudioContext {
    return this.prepare()
  }

  get isMuted(): boolean {
    return this.mix.muted
  }

  getMixState(): AudioMixState {
    return { ...this.mix }
  }

  getStatus(): AudioEngineStatus {
    return {
      mode: this.localFileCount > 0 ? 'Procedural + BGM' : 'Procedural',
      activeBgm: this.activeBgm,
      localFileCount: this.localFileCount,
      slotCount: ALL_COMBAT_AUDIO_SLOTS.length,
      warmed: this.warmed,
      synthMs: this.synthMs,
    }
  }

  private applyBusGains() {
    if (!this.ctx || !this.masterGain || !this.bgmBus || !this.sfxBus || !this.loopBus) return
    const t = this.ctx.currentTime
    this.masterGain.gain.setTargetAtTime(this.mix.muted ? 0 : this.mix.master * MASTER_HEADROOM, t, 0.02)
    this.bgmBus.gain.setTargetAtTime(this.mix.bgm, t, 0.025)
    this.sfxBus.gain.setTargetAtTime(this.mix.sfx, t, 0.025)
    this.loopBus.gain.setTargetAtTime(this.mix.sfx, t, 0.025)
  }

  setVolume(bus: 'master' | 'bgm' | 'sfx', value: number) {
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
    this.loadBgmFiles()
  }

  warm(): Promise<void> {
    return (this.warming ??= this.bake())
  }

  private async bake(): Promise<void> {
    this.prepare()
    this.setupBgmNodes()
    // Music decodes in the background; nothing waits for it.
    this.loadBgmFiles()
    const missing = BGM_SLOTS.filter((slot) => !AVAILABLE_AUDIO_FILES[slot]?.length)
    await this.synthesize(missing)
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
    else if (m.kind === 'bgm') this.setProcBgm(m.id, m.data, m.sr)
    else this.synthMs = Math.round(m.ms)
  }

  private setProcBgm(slot: BgmSlot, data: Float32Array, sr: number) {
    const buf = this.ctx!.createBuffer(1, data.length, sr)
    buf.getChannelData(0).set(data)
    this.procBuffers.set(slot, [buf])
    if (this.bgmStarted && !this.bgmSources.has(slot)) this.startBgmLoop(slot)
  }

  /** Run the synthesis in a worker; if a worker cannot be started, do it here in small slices. */
  private synthesize(bgm: BgmSlot[]): Promise<void> {
    const sampleRate = this.ctx!.sampleRate
    return new Promise((resolve) => {
      let settled = false
      const inline = async () => {
        if (settled) return
        settled = true
        for (const m of synthJobs(bgm, sampleRate)) {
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
        worker.postMessage({ bgm, sampleRate })
      } catch {
        void inline()
      }
    })
  }

  private setupBgmNodes() {
    if (!this.ctx || !this.bgmDuck) return
    for (const slot of BGM_SLOTS) {
      if (this.bgmGains.has(slot)) continue
      const g = this.ctx.createGain()
      g.gain.value = 0
      g.connect(this.bgmDuck)
      this.bgmGains.set(slot, g)
    }
  }

  private startBgmLoop(slot: BgmSlot) {
    if (!this.ctx || !this.bgmGains.has(slot)) return
    const existing = this.bgmSources.get(slot)
    if (existing) return
    const buf = this.localBuffers.get(slot)?.[0] ?? this.procBuffers.get(slot)?.[0]
    if (!buf) return
    const src = this.ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    src.connect(this.bgmGains.get(slot)!)
    src.start()
    this.bgmSources.set(slot, src)
  }

  private replaceBgmBuffer(slot: BgmSlot, buf: AudioBuffer) {
    if (!this.ctx || !this.bgmGains.has(slot)) return
    const old = this.bgmSources.get(slot)
    if (old) {
      try {
        old.stop()
        old.disconnect()
      } catch {
        // Ignore already-stopped nodes.
      }
      this.bgmSources.delete(slot)
    }
    if (this.bgmStarted) {
      const src = this.ctx.createBufferSource()
      src.buffer = buf
      src.loop = true
      src.connect(this.bgmGains.get(slot)!)
      src.start()
      this.bgmSources.set(slot, src)
    }
  }

  /** Decode the music files Vite found in public/assets/bgm. Sound-effect files are never loaded. */
  private loadBgmFiles() {
    if (this.localLoadStarted || !this.ctx) return
    this.localLoadStarted = true
    const c = this.ctx
    for (const slot of BGM_SLOTS) {
      const url = choosePreferredUrls(AVAILABLE_AUDIO_FILES[slot] ?? [])[0]
      if (!url) continue
      fetch(url)
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
        .then((bytes) => c.decodeAudioData(bytes))
        .then((buf) => {
          this.localBuffers.set(slot, [buf])
          this.replaceBgmBuffer(slot, buf)
          this.localFileCount++
          this.notify()
        })
        .catch(() => {
          // The file is missing or will not decode: fall back to the synthesized loop.
          if (!this.procBuffers.has(slot)) {
            const { data, sr } = synthBgm(slot)
            this.setProcBgm(slot, data, sr)
          }
        })
    }
  }

  /** Cross-fade smoothly into one of the 4 BGM slots. */
  setBgm(slot: BgmSlot, fadeSec = 0.35) {
    if (!this.live || !this.ctx || !this.warmed) return
    if (!this.bgmStarted) {
      this.bgmStarted = true
      for (const id of BGM_SLOTS) this.startBgmLoop(id)
    }
    if (this.activeBgm === slot) return
    this.activeBgm = slot
    const t = this.ctx.currentTime
    const tau = Math.max(0.05, fadeSec)
    for (const id of BGM_SLOTS) {
      const g = this.bgmGains.get(id)
      if (!g) continue
      const target = id === slot ? COMBAT_AUDIO_SLOTS[id].gain : 0
      g.gain.setTargetAtTime(target, t, tau)
    }
    this.notify()
  }

  /** Trigger sidechain BGM ducking for major impacts, parries, roars, and Liberations. */
  duckBgm(duckDb: number, releaseSec = 0.34) {
    if (!this.ctx || !this.bgmDuck || duckDb >= 0) return
    const t = this.ctx.currentTime
    const dip = Math.max(0.35, Math.min(1, 10 ** (duckDb / 20)))
    const until = t + releaseSec
    if (until < this.duckReleaseAt) return
    this.duckReleaseAt = until
    const g = this.bgmDuck.gain
    g.cancelScheduledValues(t)
    g.setValueAtTime(g.value, t)
    g.linearRampToValueAtTime(dip, t + 0.015)
    g.setTargetAtTime(1, t + 0.04, Math.max(0.08, releaseSec * 0.45))
  }

  private pickBuffer(slot: SfxSlot): AudioBuffer | null {
    const pool = this.procBuffers.get(slot)
    if (!pool || !pool.length) return null
    if (pool.length === 1) return pool[0]
    // Never the same variation twice in a row
    let v = Math.floor(Math.random() * (pool.length - 1))
    const prev = this.lastVariant.get(slot) ?? -1
    if (v >= prev) v++
    v %= pool.length
    this.lastVariant.set(slot, v)
    return pool[v]
  }

  /** Play any typed combat SFX slot with anti-fatigue pitch/gain spread, cooldown, voice cap & ducking. */
  play(slot: SfxSlot, rate = 1, gain = 1, opts?: { spread?: number; ignoreCooldown?: boolean }): AudioVoiceHandle {
    const spec: AudioSlotSpec | undefined = COMBAT_AUDIO_SLOTS[slot]
    if (!spec || !this.live || this.mix.muted || !this.ctx || !this.sfxBus) return SILENT_VOICE

    const nowMs = performance.now()
    if (!opts?.ignoreCooldown && spec.cooldownMs > 0) {
      const prevMs = this.lastTriggerMs.get(slot) ?? -1e9
      if (nowMs - prevMs < spec.cooldownMs) return SILENT_VOICE
    }
    this.lastTriggerMs.set(slot, nowMs)

    const buf = this.pickBuffer(slot)
    if (!buf) return SILENT_VOICE

    const pitchSpread = opts?.spread ?? spec.pitchSpread
    const finalRate = Math.max(
      0.25,
      Math.min(4, rate * (1 + (Math.random() * 2 - 1) * pitchSpread)),
    )
    const finalGain = Math.max(
      0.001,
      gain * spec.gain * (1 + (Math.random() * 2 - 1) * spec.gainSpread),
    )

    if (spec.duckDb) {
      this.duckBgm(spec.duckDb, spec.duckReleaseSec ?? 0.34)
    }

    return this.scheduleVoice(slot, buf, finalRate, finalGain, spec.maxVoices, spec.bus, REVERB[slot])
  }

  /** Play an auxiliary pre-baked buffer (`step`, `rise`) or externally computed buffer (`formsfx.ts`). */
  playExtra(name: 'step' | 'rise', rate = 1, gain = 1): AudioVoiceHandle {
    if (!this.live || this.mix.muted || !this.ctx) return SILENT_VOICE
    const buf = this.extraBuffers.get(name)
    if (!buf) return SILENT_VOICE
    const spread = name === 'step' ? 0.06 : 0
    const finalRate = rate * (1 + (Math.random() * 2 - 1) * spread)
    return this.scheduleVoice('extra:' + name, buf, finalRate, gain, name === 'step' ? 3 : 2, 'sfx', 1)
  }

  playBuffer(buffer: AudioBuffer, rate = 1, gain = 1, maxVoices = 4, tag = 'ext'): AudioVoiceHandle {
    if (!this.live || this.mix.muted || !this.ctx) return SILENT_VOICE
    return this.scheduleVoice('buf:' + tag, buffer, rate, gain, maxVoices, 'sfx', 1)
  }

  private scheduleVoice(
    key: string,
    buffer: AudioBuffer,
    rate: number,
    gain: number,
    maxVoices: number,
    bus: 'bgm' | 'sfx' | 'loop',
    send: 0 | 1 | 2 | 3 = 0,
  ): AudioVoiceHandle {
    const c = this.ctx!
    const dest = bus === 'loop' ? this.loopBus! : this.sfxBus!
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
    src.connect(amp).connect(dest)
    if (send) amp.connect(this.sends[send])

    const voice: ActiveVoice = { src, amp, stopped: false }
    list.push(voice)
    src.onended = () => {
      voice.stopped = true
      const idx = list!.indexOf(voice)
      if (idx !== -1) list!.splice(idx, 1)
    }
    src.start()

    return {
      stop(fade = 0.04) {
        if (voice.stopped) return
        voice.stopped = true
        const t = c.currentTime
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

  /** Expose pre-baked procedural buffer for offline showcase rendering (`renderCues`). */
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
