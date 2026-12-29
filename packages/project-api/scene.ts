// The base stage every project shares with the Studio (docs/architecture/overview.md#project-api): the clip the timeline
// plays, the item the browser lists, and the stage a project hands the Studio when it has a picture of its own. What only
// some projects have (characters, a Phòng tập, effects, audio, arenas, renderer controls) is an optional capability in
// its own module; a project that leaves them all out still gets the shell, the timeline, the inspector and the camera on
// the Studio's neutral stage.
import type * as T from 'three'
import type { LightRig } from '../core/lights'
import type { CharactersCapability } from './characters'
import type { PracticeCapability } from './practice'
import type { EffectsCapability } from './effects'
import type { AudioCapability } from './audio'
import type { EnvironmentCapability } from "./environment"
import type { ControlsCapability } from "./controls"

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
  /** With more than one move: from when each may be left. `cancel` is the first. */
  cancels?: number[]
  /** Each hit's hit-stop: when it lands and how long the fight freezes, in seconds. */
  stops?: [at: number, long: number][]
  /** The effect cues of the clip's events (seconds, kind), as the game fires them. */
  cues?: [at: number, kind: string][]
  /** Named beats of a long move (apps/studio/ticks.ts), drawn as labelled ticks. */
  phases?: [at: number, label: string][]
  /** What it is put together from: from second `from` up to but not `to` it shows that clip from its second `at` on. What is laid
   *  on a clip comes with it (apps/studio/project/starts.ts). */
  parts?: { clip: string; from: number; to: number; at: number }[]
  /** The clip's own frame rate, 30 when left out. */
  fps?: number
  /** Where the clip says a foot is planted: foot (0 left, 1 right), from and to in seconds. */
  footLocks?: [foot: 0 | 1, from: number, to: number][]
  /** Optional per-take controls. Interactive takes can change length and markers while running. */
  tools?: { panel: HTMLElement; revision: number }
  /** A motion of the library, solved for this body: whether it cannot be, what is wrong with it there, the worst first, and
   *  what could not be looked at; in the page's language. A motion of a file that did not come is dead too: `lost` says
   *  why; and so is a text of the project that nobody can read: `broken`. `slides`: how far a planted foot slides at most, in millimetres, here and where the motion was taken from. */
  written?: { dead: boolean; wrong: readonly string[]; unread: readonly string[]; lost?: string; broken?: true; slides?: { here: number; there: number } }
  /** It belongs to its character alone: the Studio never offers it to another one, nor as a file. */
  stays?: boolean
  /** The blade it holds: the name of its node on the stand, whose blade runs along -z and its edge along +y, the hand it is
   *  in, and the seconds in which it is drawn; all of the clip when left out. The Studio writes it into the file of the motion,
   *  so that another character can hold a blade alike. */
  blade?: { node: string; hand: 'left' | 'right'; drawn?: [from: number, to: number][] }
  /** A clip that grows during play cannot be read ahead. Set true for such a clip, or list its possible
   *  moves so the Studio can prepare their effects before the player chooses one. */
  open?: boolean | readonly string[]
}

/** A row of the Studio's item tree. Its kind comes from its id (apps/studio/workspaces.ts kindOf) and, for a boss, from
 *  the practice capability's boss list. */
export interface SceneItem {
  id: string
  group: string
  name: string
  sub: string
  /** Low, high and wide (m) of the shot that frames it on the project's own stage. */
  box: [number, number, number]
}

/** The lens of a frame: its angle in degrees, and for a stage that `zooms` how many times as large it draws and the two
 *  planes that cut the picture, in metres from the eye; left out, the stage's own. */
export interface CameraLens {
  fov: number
  zoom?: number
  near?: number
  far?: number
}
/** The Studio's camera, once a frame, before the project moves anything: write the eye, the target and the lens; `each`
 *  returns the time step the project should move by (0 holds the picture). */
export type CameraFrame = (dt: number, eye: T.Vector3, look: T.Vector3, v: CameraLens) => boolean | void

/** What a project contributes, each part optional. The Studio shows a workspace, a tab or a command only when the part
 *  it needs is here (and, for `practice` and `audio`, declared in project.json "capabilities"). */
export interface Contributions {
  characters?: CharactersCapability
  practice?: PracticeCapability
  effects?: EffectsCapability
  audio?: AudioCapability
  environment?: EnvironmentCapability
  controls?: ControlsCapability
}

/** The stage a project hands the Studio (StudioServices.mount): its own picture and loop, plus its contributions. A
 *  project without one says nothing and the Studio opens its neutral stage (apps/studio/project/neutral.ts). */
export interface ProjectStage extends Contributions {
  scene: T.Scene
  canvas: HTMLCanvasElement
  /** The fixed lights (packages/core/lights.ts), made before the warm-up and faded, never added. */
  lights: LightRig
  /** The project's frame calls `frame` for its camera and `each` for the Studio's clocks; a null frame gives the camera
   *  back to the project (its Phòng tập); `each` keeps running. */
  view(frame: CameraFrame | null, each: (raw: number) => number): void
  /** Its camera takes `zoom`, `near` and `far` of the frame's lens, not only the angle. Without perspective the Studio
   *  stands 24 times as far away and draws 24 times as large, so a stage that does not say this never shows that view. */
  zooms?: boolean
  /** Playback rate (0 stops time); without an argument, just read it. */
  rate(r?: number): number
  /** The page went to the back-forward cache: stop the loop and the sound. */
  suspend?(): void
  resume?(): void
  /** The page is going: release the loop, the renderer, workers, audio and listeners the project made. */
  dispose?(): void
}
