import type * as THREE from 'three'

export const celestialGLSL: string
export const convergenceGLSL: string
export function create(
  T: typeof THREE,
  options?: { base?: THREE.Texture | null },
): {
  root: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  frames: number
  fps: number
  markers: { frame: number }[]
  seek(frame: number, options?: { mode?: number }): void
  dispose(): void
}
