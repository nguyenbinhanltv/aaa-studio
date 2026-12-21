/** Metadata is safe to read before creating any renderer, audio context or worker. */
export interface Project {
  id: string
  name: string
  entry: string
  legacy?: boolean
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
  start(): Promise<void>
}
export const emptyResources = (): ProjectResources => ({assets: [], cues: {}, pins: {}})

