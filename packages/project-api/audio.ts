import type { Pcm } from '../audio/dsp'

/** A read-only parameter of a sound, as its code sets it. */
export type Param = [label: string, value: string]

export interface Sound {
  /** Unique in the library; "<source>:<key>" by convention. */
  id: string
  /** The name the code knows it by. */
  key: string
  /** The key as the list shows it, when that is shorter. */
  short?: string
  /** One of the library's SOURCES. */
  source: string
  /** Its group within the source. */
  group: string
  label: string
  /** Takes of it the project renders (a sound with variants); 1 for the rest. */
  variants: number
  params: Param[]
  /** A sample other sounds mix in: the inspector lists the sounds that use it rather than moves. */
  sample?: boolean
  /** A cue on a clip: who owns the clip, the cue's group, and the frame it starts on. */
  cue?: { owner: string; group: string; frame: string }
  /** The gain the library plays it at; 1 without. */
  gain?: number
}

export type AudioVoiceHandle = { stop(fade?: number): void }
/** The project's sound library, read by the Thư viện SFX (apps/studio/sfx/panel.ts). The Studio lists, plays, stops
 *  and measures; how a sound is made, which banks it reads and which moves play it are the project's. */
export interface SoundLibrary {
  /** Each source's name, for the groups and badges. */
  SOURCES: Record<string, string>
  catalogue(): Sound[]
  /** The moves that play a sound, by its key. */
  usesOf(key: string): readonly { who: string; move: string; file: string }[]
  /** The ids of the sample sounds one take of a sound mixes in. */
  samplesOf(key: string, variant?: number): string[]
  /** One take rendered into memory. */
  render(s: Sound, variant?: number): Promise<Pcm>
  /** Play a sound as the project's own fight does: through its mixer, with the reverb, the pitch and gain spread and the
   *  project level it has there; null when nothing sounds. Only for sounds `performs` names; both or neither. */
  performs?(s: Sound): boolean
  perform?(s: Sound): Promise<AudioVoiceHandle | null>
  /** The project's output, which the library plays through (so its mute silences it). */
  output: {
    isMuted: boolean
    unlock(): void
    subscribe(cb: (mix: { muted: boolean }) => void): void
    context(): AudioContext
    /** `on`: the sound lies on a frame of a clip (apps/studio/sfx/player.ts). It begins at `at` on the context's clock and
     *  sounds as a fight has it, at the project's level of it. */
    play(buffer: AudioBuffer, gain: number, on?: { at: number; sound: Sound }): AudioVoiceHandle
  }
}

/** What the project sounds like, for a film (AudioCapability.listen). */
export interface Listening {
  /** Its mix at its own levels, whatever the volume of the speakers. */
  mix: AudioNode
  /** All that the clip on the stage sounds with is there. */
  ready(): Promise<void>
  end(): void
}

/** Capability: audio, declared as "audio" in project.json (docs/architecture/overview.md#project-api). */
export interface AudioCapability {
  /** The library, loaded the first time the Thư viện SFX opens. */
  sounds(): Promise<SoundLibrary>
  /** Nothing of the project sounds while it is on, whatever the user's own setting, which stays as it is and is not
   *  stored anew: the Studio is silent while an agent uses it. */
  hush?(on: boolean): void
  /** From here to `end` its sounds play also where they are muted or hushed, and none of them comes from the speakers; the
   *  user's own setting stays as it is and is not stored anew. */
  listen?(): Promise<Listening>
}
