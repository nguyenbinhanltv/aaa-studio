import type { Pcm } from '../audio/dsp'
export type Source = 'slot' | 'extra' | 'foley' | 'cue'

/** A read-only parameter of a sound, as its code sets it. */
export type Param = [label: string, value: string]

export interface Sound {
  /** "slot:<id>", "extra:<name>", "foley:<region>", "cue:<id>". */
  id: string
  /** The name the code knows it by. */
  key: string
  source: Source
  /** Its group within the source: a slot's category, a Foley family. */
  group: string
  label: string
  /** Takes of it the engine bakes (a slot's variants); 1 for the rest. */
  variants: number
  params: Param[]
}

export type AudioVoiceHandle = { stop(fade?: number): void }
/** The project's sound library, read by the Thư viện SFX (apps/studio/sfx/panel.ts). */
export interface SoundLibrary {
  /** Who the clip cues belong to and their group, for the rows of source "cue". */
  cues?: { owner: string; group: string }
  catalogue(): Sound[]
  foleyOf(key: string, variant?: number): string[]
  renderSound(s: Sound, bank: Int16Array | null, variant?: number): Pcm
  SOURCES: Record<Source, string>
  usesOf(key: string): readonly { who: string; move: string; file: string }[]
  loadBank(): Promise<Int16Array | null>
  /** The project's mixer, which the library plays through (so its mute silences it). */
  output: {
    isMuted: boolean
    unlock(): void
    subscribe(cb: (mix: { muted: boolean }) => void): void
    context(): AudioContext
    playBuffer(
      buffer: AudioBuffer,
      rate: number,
      gain: number,
      limit: number,
      tag: string,
    ): AudioVoiceHandle
  }
}

/** Capability: audio, declared as "audio" in project.json (docs/architecture/overview.md#project-api). */
export interface AudioCapability {
  /** The library, loaded the first time the Thư viện SFX opens. */
  sounds(): Promise<SoundLibrary>
}
