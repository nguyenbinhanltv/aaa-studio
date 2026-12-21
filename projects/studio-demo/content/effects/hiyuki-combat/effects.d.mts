import type { Group, Vector3 } from 'three'
import type { Part } from './kit.mjs'
import type { Edge, Impact } from './contact.mjs'
export function effects(group: Group, traces: Record<string, Edge[]>):
  (part: Part, f: number, event: Impact | null, target: Vector3 | null, mode: string, on: boolean) => void
