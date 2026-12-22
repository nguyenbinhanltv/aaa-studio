/** Metadata is safe to read before creating any renderer, audio context or worker. */
export interface Project {
  id: string
  name: string
  entry: string
  legacy?: boolean
  lightItem?: string
  /** How many assets its catalogue lists; the project page shows it. */
  assets?: number
}

export interface ProjectResources {
  assets: {id: string, category: string, source: string}[]
  cues: Record<string,string>
  pins: Record<string,string>
  levels?: (cues: Record<string,number>) => void
}

/** Only trusted, bundled modules may contribute code. Local projects supply data only. */
export interface Integration {
  resources(): Promise<ProjectResources>
  start(services: StudioServices): Promise<void>
}
export const emptyResources = (): ProjectResources => ({assets: [], cues: {}, pins: {}})


import type {StudioHost} from "./scene"
import type {Props} from "./elements"

export interface StudioServices {
  pinnedModel(pin:{sha256:string,file:string,legacyLabel:string}):Promise<ArrayBuffer>
  mount(host:StudioHost):Promise<void>
  commands:{run(id:string,args?:unknown):Promise<unknown>}
  button(o:{size?:"sm",disabled?:boolean,attrs?:Props,onClick?:()=>void},text:string):HTMLButtonElement
  boot: {
    step(id:"gpu"|"cast"|"stage"|"warm"|"studio"):void
    done():void
    handOver(mount:()=>void):void
  }
}
