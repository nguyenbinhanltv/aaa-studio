// Capability: characters and animation (docs/architecture/overview.md#project-api). The tree's items, the book of
// characters the Nhân vật workspace reads, VRM characters on stands of their own, a showcase avatar and equipment. Every
// part is optional: a project with only local models leaves the whole capability out and the Studio lists the models
// opened from this machine and the characters finished in Xưởng nhân vật.
import type * as T from 'three'
import type { VRM } from '@pixiv/three-vrm'
import type { Clip, SceneItem } from './scene'

export interface CharacterEntry {
  id: string
  name: string
  /** What it is in the book: a character, a boss, equipment or a model opened from this machine. */
  kind: 'character' | 'boss' | 'weapon' | 'local'
  /** The tree item that shows it (a local model has its own). */
  item?: string
  /** Asset manifest keys; the first one is the visible body. A local model has its file name. */
  files: string[]
  /** `project`: a character finished in Xưởng nhân vật, read from the project's index. `studio`: the grey figure. */
  origin: 'repo' | 'local' | 'project' | 'studio'
  /** The root bone of the skeleton that drives the visible body (glTF names, before GLTFLoader drops dots). */
  rigRoot?: string
  sockets?: string[]
  gaze?: { head: string; neck?: string; eyes?: string[] }
  /** Reference only: how its rig would read as Spine 4.1 data (docs/research/spine.md). */
  spine?: { version: '4.1'; notes: string }
  notes?: string
  /** Its equipment: the tree items it carries. */
  equipment?: string[]
  /** Equipment's owner: the tree item of the character who carries it. */
  owner?: string
}

/** A piece of equipment shown on the Studio's turntable. */
export interface EquipmentModel {
  id: string
  name: string
  sub: string
  owner?: string
  model(): T.Object3D
}

export interface VrmRow {
  name: string
  label: string
  loop: boolean
  files: string[]
  /** Speed (m/s) of an in-place loop. */
  speed?: number
  /** Rounds a loop travels, with In place off, before it begins again where it stood. Left out: 3 for the clip `walk`, 2 for
   *  `run`, else 1. */
  cycles?: number
  /** Seconds each file plays in a chain before the next takes over; the whole file when left out. */
  cuts?: number[]
  group?: string
  fps?: number
  marks?: Pick<Clip, 'hits' | 'swings' | 'cancel' | 'phases'>
}
export interface VrmCharacter {
  id: string
  name: string
  /** The file: its URL, or its bytes (a model pinned in the project's editor). */
  source(): string | Promise<ArrayBuffer>
  /** The file the person imports in Tài nguyên when a pinned model is missing. */
  file?: string
  /** Its clips, in the list's order. */
  rows: readonly VrmRow[]
  /** The URL of a motion file the rows name. */
  motion(file: string): string
  /** Height and width (m) of the shot. */
  size: { tall: number; wide: number }
  /** The clip it plays once loaded; without one it stands in its rest pose with its springs settled. */
  first?: string
  rig?: Rig
}

/** Where a prop hangs on a model. A humanoid bone by its VRM name ("rightHand", "leftHand", "hips"…): `raw` for the raw
 *  bone the skin follows (a fitting pose that turns normalized joints carries it too), else the normalized bone the
 *  motion drives. Or, for any rig (a creature, a machine, a model with no humanoid), a node of the model's scene by name. */
export type AttachPoint = { bone: string; raw?: boolean } | { node: string }
/** A prop on a model and where it hangs; its own position and rotation are its place on that point. */
export interface Attachment {
  prop: T.Object3D
  at: AttachPoint
}

/** A procedural or authored motion program bound to one VRM. */
export interface MotionPlayer {
  head: T.Object3D
  /** What the player holds while a take plays: nothing (left out or empty), one prop in either hand, one in each, or
   *  props on any named node. The player puts them on when it is made; the stand takes them off at rest and puts them
   *  back on the same points when a take plays again. */
  held?: readonly Attachment[]
  pose(name: string, t: number, weight?: number): void
  capture(): void
}
export interface RigMotion {
  /** `cycles` as in VrmRow. */
  takes: readonly (Clip & { loop: boolean; label: string; cycles?: number })[]
  travel(name: string, t: number): number
  create(model: VRM): MotionPlayer
}
/** A loaded character the Studio lends a project's fighter (practice capability) while the Phòng tập holds the
 *  controls: its body, to parent under the fighter's own root, the motion player of its rig, and the call that gives
 *  it back to its stand. Before lending it the Studio poses it in its rig's idle and warms the rig's `warm` takes. */
export interface LentRig {
  body: T.Object3D
  player: MotionPlayer
  give(): void
}

export interface Rig {
  group: string
  fps: number
  idle: string
  warm: string[]
  /** The names of props fit() put on the model at rest: taken off while a take plays, and back on the node they hung
   *  from when it rests again. None when left out. */
  fitted?: readonly string[]
  fit(model: VRM): void
  motion(): Promise<RigMotion>
  width(name: string): number
  height(name: string): number
}

/** A model on a spot of its own on the shared stage (the showcase avatar's stand). */
export interface Stand {
  at: T.Vector3
  size: { tall: number; wide: number }
  holder: T.Object3D
  error: string
  ready: boolean
  load(): Promise<boolean>
  show(on: boolean): void
  lift(y: number): void
  ground(dark: boolean): void
  clips(): Clip[]
  play(name: string): void
  now(): { name: string; t?: number; dur?: number }
  seek(t: number): void
  inPlace(on: boolean): void
  tick(raw: number, rate: number): void
  elevation(): number
  closeUp(): { point: T.Vector3; angle: number } | undefined
  top(): number
  head(): number
}

/** A model the project shows on a stand of its own with its own clips (a VRM avatar and its moves). */
export interface Showcase {
  id: string
  name: string
  /** Where its file is, for the message when it is missing. */
  url: string
  /** A take that is a whole move rather than a piece of one. */
  complete(clip: string): boolean
  /** The clip a dev link opens it on (?iai). */
  clip: string
  stand(scene: T.Scene, light: T.Light): Stand
}

export interface CharactersCapability {
  /** The tree's rows, in order. */
  items: SceneItem[]
  /** The book: characters and bosses. */
  book: readonly CharacterEntry[]
  /** Equipment: its book entries and the models the turntable shows (items `w:<id>`). */
  equipment?: { entries: readonly CharacterEntry[]; models: EquipmentModel[] }
  /** VRM characters, each on a stand of its own. */
  vrms?: VrmCharacter[]
  showcase?: Showcase
}
