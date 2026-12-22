export interface StudioHost {
  stage: object
  fighter?: object
}
export interface Integration {
  start(mount: (host: StudioHost) => void): Promise<void>
}
