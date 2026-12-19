import type { Vector3 } from 'three'
import type { Part } from './kit.mjs'
export type Impact = { at: number; point: Vector3; kind: 'hit' | 'block' | 'parry' }
export type Edge = { base: Float32Array; mid: Float32Array; tip: Float32Array }
export function contact(part: Part, trace: Edge[], target: Vector3, mode: string): Impact | null
