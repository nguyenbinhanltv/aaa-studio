// Capability: a Phòng tập (practice room), declared as "practice" in project.json (docs/architecture/overview.md#project-api).
// Everything a fighting game supplies lives here: the fighter's root and clips, the opponents, a boss's clock, hit-stop
// and shake, the fight's slot that loads on demand, its keys and its HUD, and the rules of entering, leaving and
// testing the fight. The Studio shows the Phòng tập workspace, the dummy, the boss rows and the practice commands only
// when a project registers this; it enters and leaves the room, hands the keys, the mouse and the camera to the project
// and shows what the project reports. Nothing else in the contract names a fighter.
import type * as T from 'three'
import type { Clip } from './scene'
import type { LentRig } from './characters'

/** One row of a fighter's move table (its data file): what the move deals when it connects, and its sound. */
export interface FighterMove {
  /** Taken off the opponent's life. */
  power: number
  /** Taken off the opponent's stagger gauge. */
  shred: number
  /** Seconds of hit-stop. */
  stop: number
  /** Lands as a heavy hit: the heavy impact, its sparks and its shake. */
  heavy?: boolean
  /** What its module sounds as it swings (tick's `sound`); without one it swings silent. */
  sound?: FighterSound
}
/** One row of a fighter's action map (its data file): the keys and buttons that ask for the action. The fight reads its
 *  keys from the rows of the fighter on stage, and hands the action's name to its module (press(), FighterInput.held). */
export interface FighterAction {
  /** A key by KeyboardEvent.code ("KeyE", "Space"), "Shift" for either Shift key, "MouseLeft" or "MouseRight". The
   *  fight keeps some for itself (its project's list: walking, the lock, the reset...). */
  keys: readonly string[]
  /** An ability of the fight itself, by its project's name for it: the press runs that and not the fighter's module
   *  (Studio Demo's "echo"). */
  fight?: string
  /** Numbers its module applies. Seconds before it can be used again. */
  cooldown?: number
  /** Seconds it cannot be hurt for once it starts. */
  invincible?: number
  /** Seconds into it when another action may take over. */
  exit?: number
  /** What its module sounds as it starts. */
  sound?: FighterSound
}
/** A fighter's data file: its numbers and words, which its module reads instead of constants of its own. Adding a
 *  fighter is this file and the module that makes a PracticeFighter from it. */
export interface FighterData {
  /** A fighter the person picks: the id of its VrmCharacter (CharactersCapability.vrms). */
  id: string
  name: string
  /** The line under its name. */
  sub?: string
  /** Its health: what the opponent's blows take off, out of which the HUD shows it. */
  hp: number
  /** How far in front of it the target dummy stands (metres). */
  dummyGap: number
  /** Seconds a blow holds it: it flinches and no press acts. */
  flinch: number
  /** Its action map, by the action's name: every key it answers. "attack" is its basic attack, the one the Studio's
   *  hit-stop check presses; a key no row names does nothing. */
  actions: Readonly<Record<string, FighterAction>>
  /** Its move table by move (clip) name, in combo order; empty for a fighter without moves. */
  moves: Readonly<Record<string, FighterMove>>
  /** How fast it travels, by gait (metres a second). */
  speeds?: Readonly<Record<string, number>>
  /** A fighter the person picks in the Phòng tập: how the Phòng tập offers it. */
  pick?: FighterPick
}
/** What a move or an action plays: a sound of the project's registry by key, at this rate and gain; `blade` lets it
 *  follow the weapon across the screen (side and tip speed). */
export interface FighterSound {
  sound: string
  rate: number
  gain: number
  blade?: boolean
  /** What the sound library says plays it. */
  label: string
}
/** How the Phòng tập offers a fighter the person picks: its command ("practice.<name>"), weapon and help line. */
export interface FighterPick {
  command: string
  weapon: string
  help: string
}
/** What the person asks of the fighter this frame. */
export interface FighterInput {
  /** The way to go on the ground, from the camera (length 0 or 1). */
  move: T.Vector3
  /** Is a key or button of this action (FighterData.actions) held down now? */
  held(action: string): boolean
}
/** What a press came to: acted on, too early (the fight keeps it a moment and tries again), or refused. */
export type PressResult = 'ok' | 'busy' | 'no'
/** The one fighter contract: every fighter of the Phòng tập, the project's stand-in included, is one. The fight, its
 *  HUD, the test hooks and the hit-stop check read the fighter on stage only through these members. */
export interface PracticeFighter<FightState = unknown> {
  id: string
  name: string
  /** Its data file. */
  data: FighterData
  reset(): void
  hurt(): void
  /** A key of one of its actions (FighterData.actions) was pressed. */
  press(action: string): PressResult | void
  tick(
    dt: number,
    input: FighterInput,
    state: FightState,
    strike: (power: number, shred: number, heavy: boolean, stop: number, at: T.Vector3) => void,
    /** Play a sound of its data now (a move's or an action's); none is silence. */
    sound: (what: FighterSound | undefined) => void,
  ): void
  /** Off stage: the character it borrowed goes back. */
  release(): void
  /** Its weapon's point and base (a hand's anchors without one), and its head. */
  tip: T.Object3D
  base: T.Object3D
  head: T.Object3D
  /** How fast it goes now (metres a second), for the camera's arm. */
  speed: number
  /** What it is doing, in words, for the HUD. */
  label: string
  /** What the move playing dealt, and the combo so far. */
  damage: number
  total: number
  /** What it plays: the clip's name, and its clock when it has one. */
  now(): { name: string; t?: number; dur?: number }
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
  /** Keys of the fight itself, whoever fights, that no fighter's `help` names: the key and what it does. The Studio shows
   *  them in its guide and on the fight's bar. */
  keys?: readonly (readonly [key: string, what: string])[]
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
