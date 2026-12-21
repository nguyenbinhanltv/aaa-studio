import type * as T from 'three'
import type { VRM } from '@pixiv/three-vrm'
import type { LightRig } from '../core/lights'
import type { Cast, CastRoom, RoomInfo } from './effects'
import type { SoundLibrary } from './audio'

export interface Clip {
  name: string
  dur: number
  /** What the list calls it, when not by its name. */
  label?: string
  /** Heading it stands under in the list. */
  group?: string
  /** Seconds into it: blows landing, the blade moving, camera cuts. */
  hits?: number[]
  swings?: [from: number, to: number][]
  cuts?: number[]
  /** Seconds into it from which the next move may start (apps/studio/ticks.ts). */
  cancel?: number
  /** Each hit's hit-stop: when it lands and how long the fight freezes, in seconds. */
  stops?: [at: number, long: number][]
  /** The effect cues of the clip's events (seconds, kind), as the game fires them. */
  cues?: [at: number, kind: string][]
  /** Named beats of a long move (apps/studio/ticks.ts), drawn as labelled ticks. */
  phases?: [at: number, label: string][]
  /** The clip's own frame rate, 30 when left out (Studio v2 V1 adds the field; L5 fills it). */
  fps?: number
  /** Where the clip says a foot is planted (a clip's own footLocks meta): foot (0 left, 1 right),
   *  from and to in seconds. Studio v2 A3 draws them on the "Khóa khai báo" lane beside the measured ones. */
  footLocks?: [foot: 0 | 1, from: number, to: number][]
  /** Optional per-take controls. Interactive takes can change length and markers while running. */
  tools?: { panel: HTMLElement; revision: number }
}
export interface CharacterEntry {
  id: string
  name: string
  /** What it is in the book: a character, a boss, a weapon (equipment) or a model opened from this machine. */
  kind: 'character' | 'boss' | 'weapon' | 'local'
  /** The tree item that shows it: hiyuki, tacet (a local model has its own). */
  item?: string
  /** Asset manifest keys; the first one is the visible body. A local model has its file name. */
  files: string[]
  /** Since round A8, `project`: a character finished in Xưởng nhân vật, read from the project's index (./project.ts). */
  origin: 'repo' | 'local' | 'project'
  /** The root bone of the skeleton that drives the visible body (glTF names, before GLTFLoader drops dots). */
  rigRoot?: string
  sockets?: string[]
  gaze?: { head: string; neck?: string; eyes?: string[] }
  /** Reference only: how its rig would read as Spine 4.1 data (docs/research/spine.md). */
  spine?: { version: '4.1'; notes: string }
  notes?: string
  /** Its equipment: the tree items of its weapons (w:...). */
  equipment?: string[]
  /** A weapon's owner: the tree item of the character who carries it. */
  owner?: string
}

export interface Weapon {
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

export interface MotionPlayer {
  sword: T.Group
  head: T.Object3D
  pose(name: string, t: number, weight?: number): void
  capture(): void
}
export interface RigMotion {
  takes: readonly (Clip & { loop: boolean; label: string })[]
  travel(name: string, t: number): number
  create(model: VRM): MotionPlayer
}
export interface Rig {
  group: string
  fps: number
  idle: string
  warm: string[]
  attachment: string
  fit(model: VRM): void
  motion(): Promise<RigMotion>
  width(name: string): number
  height(name: string): number
}
export interface PracticeFighter<Action = string, FightState = unknown> {
  id: string
  name: string
  reset(): void
  hurt(): void
  press(action: Action): unknown
  tick(
    dt: number,
    move: T.Vector3,
    held: boolean,
    state: FightState,
    strike: (power: number, shred: number, heavy: boolean, stop: number, at: T.Vector3) => void,
    sound: (cue: 'dash' | 'swing' | 'heavy') => void,
  ): void
  release(): void
  tip: T.Object3D
  base: T.Object3D
  head: T.Object3D
  dummyGap: number
  speed: number
  label: string
  damage: number
  total: number
  now(): { name: string; t: number; dur: number }
}
export type FighterBuilder = (
  hero: T.Object3D,
  target: T.Vector3,
  player: MotionPlayer,
  release: () => void,
) => PracticeFighter
export interface FighterEntry extends VrmCharacter {
  file: string
  command: string
  weapon: string
  help: string
  build(): Promise<FighterBuilder>
}
interface Stand {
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
export interface SceneItem {
  id: string
  group: string
  name: string
  sub: string
  box: [number, number, number]
}
export type SlotId = 'fight'
export type ItemSet = { fight: boolean }
export type ArenaId = string
export type Ground = 'light' | 'dark' | 'fixed'
export interface Arena {
  readonly id: ArenaId
  readonly label: string
  readonly key: '1' | '2' | '3'
  /** Its own objects, in the scene and hidden while another arena is up (the old arena's are the game's). */
  readonly root: T.Object3D
  /** The rig's lights it fades to on entering. */
  readonly lights: Record<string, number>
  /** Light or dark ground (the grid's switch), or fixed. */
  readonly ground: Ground
  readonly ownGround?: boolean
  enter(): void
  leave(): void
}

export interface FxHost {
  /** One of the construct's strikes: parried (gold) or dodged (red). */
  strike(parry: boolean): void
}
type Step = [at: number, run: (h: FxHost) => void]
export interface Fx {
  id: string
  name: string
  /** What the player does to get it. */
  how: string
  steps: Step[]
  /** Seconds it takes, when it outlasts its clip. */
  lasts?: number
  /** Needs the target out: it plays round it, or only counts when it lands. */
  target?: boolean
}

export interface SceneTools {
  fx: Record<string, Fx[]>
  arenas(scene: T.Scene, objects: T.Object3D[]): { backdrops: Arena[]; environment: Arena }
  casts: readonly Cast[]
  arenaNames: Record<string, string>
  rooms: RoomInfo[]
  layers: {
    SHOCK: readonly { name: string; kind: 'object' | 'geometry'; file: string }[]
    POOL: string
    BASE: { id: string; name: string; hint: string }[]
  }
  videos: { sets: string[][]; clips: string[][]; chapter: string; folder: string }
  castRoom(id: string): Promise<CastRoom | undefined>
  unlockAudio(): void
  sounds(): Promise<SoundLibrary>
  items: SceneItem[]
  bosses: string[]
  strikes: Clip[]
  characters: readonly CharacterEntry[]
  equipment: readonly CharacterEntry[]
  weapons: Weapon[]
  fighters: FighterEntry[]
  avatar: { id: string; name: string; url: string; complete(name: string): boolean }
  avatarStand(scene: T.Scene, light: T.Light): Stand
  showcaseClip: string
  opponents: readonly (readonly [string, string, string])[]
  needs(id: string): ItemSet
  covers(set: ItemSet, id: string): boolean
  hudOnPage(on: boolean): void
  capture(on: boolean): void
}
let installed: SceneTools | undefined
export function installScene(tools: SceneTools) {
  installed = tools
}
export function sceneTools() {
  if (!installed) throw Error('Scene is not installed')
  return installed
}
export interface StudioHost {
  scene: T.Scene
  canvas: HTMLCanvasElement
  /** Studio v2 G9b: what the page loaded at start-up (projects/studio-demo/content/items.ts): the fight, if it came. Studio v2
   *  G9c: what it has loaded so far, read each time (an item loaded in the page counts once it passed the warm gate). */
  readonly items: ItemSet
  /** Studio v2 G9c: load an item's slot in the page through the warm gate; `progress` gets done of total (percent).
   *  Rejects if the files do not come. */
  load(id: SlotId, progress?: (done: number, total: number) => void): Promise<void>
  /** The fighter's ground position. */
  pos: T.Vector3
  /** The fighter's root: its rotation is her facing. */
  hero: T.Object3D
  /** The fighter's head joint, for the portrait. */
  head(): T.Object3D
  /** The Torii arena's own objects. */
  arena: T.Object3D[]
  /** The fixed lights (packages/core/lights.ts), made before the warm-up (`src/main.ts` studio-10) and faded, never added. */
  lights: LightRig
  /** Stand the fighter clean: no effects, flight or Transcendence left from before. */
  settle(): void
  /** The old inspector's clip demos ("idle", "combo1", ...). */
  preview(kind: string): void
  /** Take over the game camera, and look in once a frame before the game moves (`each` returns the time to move it by).
   *  A null frame (the Phòng tập) gives the camera back to the fight; `each` keeps running. */
  view(
    frame: ((dt: number, eye: T.Vector3, look: T.Vector3, v: { fov: number }) => boolean | void) | null,
    each: (raw: number) => number,
  ): void
  /** Who stands opposite in the Phòng tập; null: the Studio's quiet stage. */
  opponent(kind: string | null): void
  fighter(next: PracticeFighter | null): void
  /** Studio v2 A5: hit-stop on or off and the camera shake's gain (0 to 1); the fight reads both every frame. */
  tuning: { stop: boolean; shake: number }
  /** The fighter's weapon point and head, for tests. */
  tip(): number[]
  /** Studio v2 V4: the fighter's sword hilt, the anchor "Chuôi" of a placed reference effect. */
  hilt?(): number[]
  /** Where the fight's camera is and its lens, for tests. */
  lens(): number[]
  /** Hide the boss. */
  solo(on: boolean): void
  /** Playback rate (0 stops time); without an argument, just read it. */
  rate(r?: number): number
  /** What the fighter is playing: clip name, seconds in, length. */
  clip(): { name: string; t?: number; dur?: number }
  /** Every clip of the fighter. */
  clips(): Clip[]
  /** Start one of them from its first frame. */
  playClip(name: string): void
  /** Move the playing clip to `t` seconds. */
  seek(t: number): void
  /** Hold the fighter where it stands (no root motion). */
  inPlace(on: boolean): void
  /** A game input, cooldown and charge refilled. */
  press(a: string): void
  /** Stand the construct in front of the fighter as a target. */
  dummy(on: boolean): void
  /** Boss mode: show this boss alone (the fighter stands back), or end it. */
  boss(kind: string | null): void
  /** Start one attack of the boss's fight clock: parried (gold) or dodged (red). */
  attack(parry: boolean): void
  /** The fight's attack clock: the telegraph runs 2.25 s .. 3.14 s. */
  clock: number
  /** The boss's group (the construct). */
  enemy: T.Object3D
  /** Where the boss stands. */
  target: T.Vector3
}
