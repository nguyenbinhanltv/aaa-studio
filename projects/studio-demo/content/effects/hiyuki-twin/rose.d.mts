import type { Group, Vector3 } from 'three'

export function create(trace: Vector3[][]): {
  root: Group
  seek(frame: number, enabled: boolean): void
}
