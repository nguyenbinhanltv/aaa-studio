import type * as T from 'three'
import type { Pass } from 'three/addons/postprocessing/Pass.js'
/** How a source can be scrubbed. pure: the picture depends on the frame number only. resim: going back means reset
 *  and step forward again. live: the fight holds the clock, so it can only be played again from the start. */
export type Scrub = 'pure' | 'resim' | 'live'
export type Outcome = 'hit' | 'miss' | 'cancel' | 'block'
export interface SeekState {
  outcome: Outcome
  /** The frame a cancel happened. */
  cancelAt: number
}
export interface Licence {
  spdx: 'MIT'
  holder: string
  page: string
  sha256: string
}
export interface Layer {
  id: string
  name: string
  on: boolean
  /** What to look at when the layer is switched (the library labs' hints). */
  hint?: string
  /** A layer that is simulated on: going back resets it and steps it forward again (Nguyệt Môn's GPU embers). */
  resim?: boolean
}

export interface EffectSource {
  /** "game:tacet:parry" | "clip:hiyuki:<clip>" | "spec:sample" | "lib:eclipse" | "vendor:fireball" */
  readonly id: string
  readonly name: string
  readonly origin: 'game' | 'spec' | 'library' | 'vendor'
  /** scene: drawn in the Studio's own scene; room: in a room's viewport. */
  readonly stage: 'scene' | 'room'
  readonly scrub: Scrub
  readonly fps: number
  readonly frames: number
  readonly loop: boolean
  /** null for live sources: the game draws them. */
  readonly root: T.Object3D | null
  readonly markers: readonly { frame: number; kind: string }[]
  readonly outcomes: readonly Outcome[]
  /** The frame a cancel happens unless the player is given another (a library spell cancels at 72 % of its contact). */
  readonly cancelAt?: number
  readonly licence?: Licence
  layers(): Layer[]
  setLayer(id: string, on: boolean): void
  /** After warm, playing links no new shader program. */
  warm(gl: T.WebGLRenderer, camera: T.Camera, scene: T.Scene): Promise<void>
  seek(frame: number, state: SeekState): void
  /** Sync an optional soundtrack with the continuous room clock, including pauses. */
  transport?(seconds: number, rate: number): void
  /** The frame it is on, for live sources that keep their own clock. */
  at?(): number | undefined
  dispose(): void
}

/** Visibility overrides for a source's layers, applied after each seek. A layer given `on: false` starts switched off. */
export interface RoomLook {
  draw?(gl: T.WebGLRenderer, camera: T.PerspectiveCamera): void
  scene?: T.Scene
  /** The room's own pass, between the scene and the bloom. */
  pass?: Pass
  /** The room's own pass after the bloom (a colour grade), before the output pass. */
  grade?: Pass
  /** The renderer's tone mapping, which the output pass applies; none unless the room asks. */
  toneMapping?: T.ToneMapping
  /** `on: false` skips the bloom for a frame (a room's glow layer); the room may change it between frames. */
  bloom?: { strength: number; radius: number; threshold: number; on?: boolean }
  /** The drawing buffer changed size (device pixels) and the camera's aspect with it. */
  resize?(width: number, height: number): void
}
export interface RoomView {
  readonly canvas: HTMLCanvasElement
  readonly gl: T.WebGLRenderer
  readonly camera: T.PerspectiveCamera
  /** An empty scene drawn after each frame: apps/studio/perf.ts watches it for the room's numbers. */
  readonly meter: T.Scene
  set(look: RoomLook): void
  /** Draw now, if the viewport shows. */
  draw(): void
  /** Returns what the renderer still held once the viewport's own passes were gone: 0 and 0 when the room cleaned up. */
  dispose(): { geometries: number; textures: number }
}

export type Cast = { id: string; title: string; duration: number }
export interface CastRoom {
  id: string
  title: string
  sources(): EffectSource[]
  state(): unknown
  unmount(): void
  mount(
    el: HTMLElement,
    ctx: {
      panel: HTMLElement
      stage: { dress(scene: T.Scene): { floor(on: boolean): void } }
      view: RoomView
      initial: unknown
      command(id: string, label: string, run: () => void): void
      toggle(id: string, label: string, on: boolean, set: (on: boolean) => void): void
      seek(f: number): void
    },
  ): Promise<void>
}

export function layerSet(
  list: {
    id: string
    name: string
    hint?: string
    resim?: boolean
    on?: boolean
    nodes: () => T.Object3D[]
  }[],
) {
  const off = new Set<string>(list.filter((l) => l.on === false).map((l) => l.id))
  return {
    layers: (): Layer[] =>
      list.map((l) => ({ id: l.id, name: l.name, on: !off.has(l.id), hint: l.hint, resim: l.resim })),
    set(id: string, on: boolean) {
      if (on) off.delete(id)
      else off.add(id)
    },
    has: (id: string) => !off.has(id),
    apply() {
      for (const l of list) if (off.has(l.id)) for (const n of l.nodes()) n.visible = false
    },
  }
}

export interface RoomInfo {
  id: string
  /** The library's numbering of its exercises. */
  range: string
  summary?: string
  title: string
  topics: string
  /** The loop that moves it in; a room runs in the Studio once its loop is done. */
  loop: string
  ready: boolean
}

/** What an effect entry may ask the Studio while it plays: start one of the item's clips on the timeline. */
export interface FxHost {
  play(clip: string): void
}
type FxStep = [at: number, run: (h: FxHost) => void]
/** An entry of Kỹ năng VFX's move list. */
export interface Fx {
  id: string
  name: string
  /** What the player does to get it. */
  how: string
  steps: FxStep[]
  /** Seconds it takes, when it outlasts its clip. */
  lasts?: number
  /** Needs a target out: it plays round it, or only counts when it lands. */
  target?: boolean
}

/** Capability: effects (docs/architecture/overview.md#project-api). Kỹ năng VFX shows only with moves; Thư viện VFX
 *  with rooms, casts or the reference library ("vfx-library" in project.json). */
export interface EffectsCapability {
  /** Each tree item's entries. */
  moves: Record<string, Fx[]>
  /** Rooms of the library the project lists, and the casts it supplies (their room comes from castRoom). */
  rooms?: RoomInfo[]
  casts?: readonly Cast[]
  castRoom?(id: string): Promise<CastRoom | undefined>
  /** Start the project's audio for a cast (a click unlocks it). */
  unlockAudio?(): void
  /** The name of the palette the project's effects draw with, kept in notes, links and QA bundles. */
  palette?(): string
  /** The scene objects that make the move layers of the Kỹ năng tab (apps/studio/vfx/layers.ts). */
  layers?: {
    SHOCK: readonly { name: string; kind: 'object' | 'geometry'; file: string }[]
    POOL: string
    BASE: { id: string; name: string; hint: string }[]
  }
  /** Exported videos of the project's own skills (dev pages only): sets, clips, the chapter's heading, their folder. */
  videos?: { sets: string[][]; clips: string[][]; chapter: string; folder: string }
}
