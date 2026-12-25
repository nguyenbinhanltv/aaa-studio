// The project API (docs/architecture/overview.md#project-api): what an installed project and the Studio say to each
// other. The base below (identity, resources, start, the Studio's services, the stage) is all a project must know;
// characters, practice, effects, audio and environment are optional capabilities in their own modules.

/** What project.json may declare (apps/api/registry.ts CAPABILITIES). */
export type Capability = 'vfx-library' | 'vfx-jobs' | 'asset-budgets' | 'practice' | 'avatar' | 'audio'

/** Metadata is safe to read before creating any renderer, audio context or worker (the registry's Package). */
export interface Project {
  id: string
  name: string
  entry: string
  /** The package ships its page; otherwise the Studio supplies it at the same URL. */
  ownPage?: boolean
  legacy?: boolean
  lightItem?: string
  capabilities?: Capability[]
  /** How many assets its catalogue lists; the project page shows it. */
  assets?: number
  /** QA defaults the shared tools read instead of naming the project's content. */
  qa?: { golden: string[] }
}

export interface ProjectResources {
  /** `sha256`: of the file; a model that names it has its picture in Assets. */
  assets: {id: string, category: string, source: string, sha256?: string}[]
  cues: Record<string,string>
  pins: Record<string,string>
  levels?: (cues: Record<string,number>) => void
}

/** Only trusted, bundled modules may contribute code. Local projects supply data only. */
export interface Integration {
  resources(): Promise<ProjectResources>
  /** Build what the project needs. Hand the Studio a stage of its own with services.mount(); return without one and
   *  the Studio opens its neutral stage with no capability; call services.standalone() for a page without the Studio. */
  start(services: StudioServices): Promise<void>
}
export const emptyResources = (): ProjectResources => ({assets: [], cues: {}, pins: {}})

import type {ProjectStage} from "./scene"
import type {Props} from "./elements"

export type BootStep = "gpu"|"cast"|"stage"|"warm"|"studio"
export interface StudioServices {
  /** The project this page opened. */
  project: Project
  /** The viewport's canvas, made by the Studio: the project draws its picture into it. */
  canvas: HTMLCanvasElement
  pinnedModel(pin:{sha256:string,file:string,legacyLabel:string}):Promise<ArrayBuffer>
  /** Whether the person signed in to a hosted Studio has no such file, the address of a public one or a pinned model: the
   *  project then leaves its item out. On a computer of one's own always false: there the stage says how to get the file. */
  lacks(file:string|{sha256:string}):Promise<boolean>
  /** Give the Studio the project's own stage and what it contributes (scene.ts ProjectStage). */
  mount(stage:ProjectStage):Promise<void>
  /** This page stays the project's own (a test page such as ?qa): the Studio does not mount and drops its frame. */
  standalone():void
  commands:{run(id:string,args?:unknown):Promise<unknown>}
  button(o:{size?:"sm",disabled?:boolean,attrs?:Props,onClick?:()=>void},text:string):HTMLButtonElement
  /** The Studio's loading screen: a step begins; done() ends the project's part of it. */
  boot: {
    step(id:BootStep):void
    done():void
    handOver(mount:()=>void):void
  }
}

export type {Clip, SceneItem, CameraFrame, Contributions, ProjectStage} from "./scene"
export type {CharacterEntry, EquipmentModel, VrmRow, VrmCharacter, MotionPlayer, RigMotion, Rig, Stand, Showcase, CharactersCapability} from "./characters"
export type {PracticeFighter, FighterBuilder, FighterEntry, FighterData, FighterMove, FighterAction, FighterPick, FighterSound, FighterInput, PressResult, PracticeHost, PracticeBoss, PracticeSlot, PracticeCapability} from "./practice"
export type {Arena, ArenaId, Ground, EnvironmentCapability} from "./environment"
export type {Fx, FxHost, EffectsCapability, Cast, CastRoom, RoomInfo, EffectSource} from "./effects"
export type {Sound, SoundLibrary, AudioCapability, Listening} from "./audio"
export type {Control, ControlPlace, ActionControl, ToggleControl, ChoiceControl, RangeControl, ControlsCapability} from "./controls"
