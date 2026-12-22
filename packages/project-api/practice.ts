// Capability: a Phòng tập (practice room), declared as "practice" in project.json (docs/architecture/overview.md#project-api).
// Everything a fighting game supplies lives here: the fighter's root and clips, the opponents, a boss's clock, hit-stop
// and shake, the fight's slot that loads on demand, its keys and its HUD, and the rules of entering, leaving and
// testing the fight. The Studio shows the Phòng tập workspace, the dummy, the boss rows and the practice commands only
// when a project registers this; it enters and leaves the room, hands the keys, the mouse and the camera to the project
// and shows what the project reports. Nothing else in the contract names a fighter.
import type * as T from 'three'
import type { Clip } from './scene'
import type { LentRig } from './characters'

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
/** Makes the fighter from the character the Studio lends it: the project parents `rig.body` under its own fighter root
 *  and calls `rig.give()` when the fighter is released. */
export type FighterBuilder = (rig: LentRig) => PracticeFighter
/** A VRM character of the characters capability (same id) that can fight in the Phòng tập. */
export interface FighterEntry {
  /** The id of its VrmCharacter (CharactersCapability.vrms). */
  id: string
  name: string
  /** The command that puts it on stage ("practice.<name>"). */
  command: string
  weapon: string
  help: string
  build(): Promise<FighterBuilder>
}

/** The fight's own picture: the fighter on stage when no other item is, its clips and its controls. */
export interface PracticeHost {
  /** The fighter's ground position. */
  pos: T.Vector3
  /** The fighter's root: its rotation is its facing. */
  hero: T.Object3D
  /** The fighter's head joint, for the portrait. */
  head(): T.Object3D
  /** Stand the fighter clean: no effects or flight left from before. */
  settle(): void
  /** The fighter in its rest stance: no move playing. */
  stance(): void
  /** Who stands opposite in the Phòng tập; null: the Studio's quiet stage. */
  opponent(kind: string | null): void
  /** Hit-stop on or off and the camera shake's gain (0 to 1); the fight reads both every frame. */
  tuning: { stop: boolean; shake: number }
  /** The fighter's weapon point and head, for tests. */
  tip(): number[]
  /** The fighter's hilt, the anchor "Chuôi" of a placed reference effect. */
  hilt?(): number[]
  /** Where the fight's camera is and its lens, for tests. */
  lens(): number[]
  /** Hide the opponent. */
  solo(on: boolean): void
  /** What the fighter is playing: clip name, seconds in, length. */
  clip(): { name: string; t?: number; dur?: number }
  /** Every clip of the fighter. */
  clips(): Clip[]
  playClip(name: string): void
  seek(t: number): void
  /** Hold the fighter where it stands (no root motion). */
  inPlace(on: boolean): void
  /** Stand a target in front of the fighter. */
  dummy(on: boolean): void
  /** Where the opponent stands (the target in front of the fighter, or the boss). */
  target: T.Vector3
}

/** The bosses of the practice room: their rows in the tree play the attack clock as clips. */
export interface PracticeBoss {
  /** The tree items that are bosses. */
  ids: string[]
  clips: Clip[]
  /** Show this boss alone (the fighter stands back), or end boss mode. */
  show(kind: string | null): void
  /** Start one of its clips. */
  play(clip: string): void
  now(): { name: string; t?: number; dur?: number }
  seek(t: number): void
  /** Mid-attack: a move it plays is not over yet. */
  busy(): boolean
  /** Its group (it stands at PracticeHost.target). */
  group: T.Object3D
}

/** The fight is a slot of its own, loaded the first time it is needed, behind the Studio's cover. */
export interface PracticeSlot {
  loaded(): boolean
  /** Does this tree item need the fight to show? */
  needed(item: string): boolean
  load(progress?: (done: number, total: number) => void): Promise<void>
}

export interface PracticeCapability {
  host: PracticeHost
  fight: PracticeSlot
  fighters: FighterEntry[]
  /** id, label, title of each opponent the Phòng tập offers. */
  opponents: readonly (readonly [string, string, string])[]
  /** The opponent faced until the person picks another (an id of `opponents`); the first one when left out. */
  opponent?: string
  /** The Phòng tập takes the controls: the fighter in its rest stance and clean, then the fighter `fighter` makes on
   *  (left out: the stand-in) and `opponent` facing it. The Studio then gives the project its camera and calls
   *  capture(true). */
  enter(o: { fighter?: () => PracticeFighter; opponent: string }): void
  /** The controls go back: the fighter off, nobody opposite, everything clean. The Studio then calls capture(false)
   *  and takes its camera back. */
  leave(): void
  /** The move of the Studio's hit-stop and shake check (Kiểm thử): from a clean stance, the fighter's basic attack on
   *  a target in front of it. Says whether that target stands, so the Studio frames both. */
  probe?(): { target: boolean }
  boss?: PracticeBoss
  /** The stand-in fighter's name and line, shown while no fighter of `fighters` is on stage. */
  standIn: { name: string; sub: string }
  /** The fight's keys and mouse listen only while the Phòng tập holds control. */
  capture(on: boolean): void
  /** The fight's HUD in the page (the Phòng tập, with "HUD trận đấu" on). */
  hud?(on: boolean): void
}
