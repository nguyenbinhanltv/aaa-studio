import type * as T from 'three'

export function createSpell(entry: { id: string; frames: number }): {
  root: T.Group
  core: T.Group
  extra: T.Group
  seek(frame: number, settings?: { outcome?: string; cancelAt?: number; core?: boolean }): void
  dispose(): void
}

export function createFilm(gl: T.WebGLRenderer): {
  draw(scene: T.Scene, camera: T.Camera, root?: T.Group, glow?: boolean): void
  dispose(): void
}
