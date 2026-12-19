import type { Vector3 } from 'three'
import type { create as standard } from './rose.mjs'
export function create(trace: Vector3[][], variant?: number): ReturnType<typeof standard>
